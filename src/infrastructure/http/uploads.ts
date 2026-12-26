/**
 * @module
 * Upload helpers — read side.
 *
 * The write side (where files land, how they are named) lives in `@infrastructure/http/middlewares/upload`.
 * This module only normalizes what multer left on the request.
 */

import path from 'node:path';
import type { Request } from 'express';
import { imageStore } from '@infrastructure/adapters/image-store';
import { bodyRecordOf } from '@infrastructure/http/request';
import { uploadConfig } from '@infrastructure/http/config';

/**
 * Extract the uploaded file's path from a multer-processed request, wrapped in a one-item array,
 * or `undefined` when nothing was uploaded.
 *
 * Every route mounts `upload.image()`, which is `multer.single()` under a fixed field name — so
 * `request.file` is the only shape multer ever populates here; `request.files` (`.array()` /
 * `.fields()`) is a different multer mode this codebase never mounts.
 *
 * The path is built again from the staging folder and the bare file name, which gives the path multer
 * already had (`resolveUploadDestination`). Written so for CodeQL, which reads everything under
 * `request.file` as the visitor's text and knows `path.basename`.
 *
 * @param request - Express request already processed by a multer middleware
 */
export function getFormFiles(request: Request): string[] | undefined {
    return request.file
        ? [path.join(uploadConfig().NODE_UPLOAD_STAGING_PATH, path.basename(request.file.path))]
        : undefined;
}

/** What a write controller needs from the image half of its request. */
export interface RequestImage {
    /**
     * The url to persist: this request's upload if it carried one and it was digested inline
     * (no broker configured), the pending-image placeholder if a broker will digest it later, or
     * otherwise `null` when the body asked to remove the image, else `undefined`. A url string
     * from the body is never passed on. An upload always wins over a body `null` when both are
     * present: the caller sent bytes, which is a stronger statement of intent.
     */
    imageUrl: string | null | undefined;
    /**
     * The thumbnail url to persist alongside {@link imageUrl} — set together with it in the
     * inline case, the pending-thumbnail placeholder together with the placeholder `imageUrl`, and
     * `undefined` when nothing was uploaded: a body `imageUrl` is either `null` (remove) or
     * dropped, so there is never a url to derive a thumbnail from.
     */
    thumbnailUrl: string | undefined;
    /**
     * The quarantine key to persist as `pendingImageKey`, so the eventual digest job's conditional
     * writeback can find this record — `undefined` whenever {@link imageUrl} is already final
     * (inline digest, or no upload at all).
     */
    pendingImageKey: string | undefined;
    /**
     * Remove whatever THIS request's upload left behind — quarantine file if still pending, or
     * the promoted image and thumbnail if digested inline — on a path about to answer an error.
     * Never keyed on anything the body named: deleting that would destroy a file this request
     * didn't create. No-op when nothing was uploaded. Never rejects.
     */
    deleteUpload: () => Promise<boolean>;
}

/**
 * Read the image a write request carries, and the undo for it.
 *
 * An uploaded file outranks a body `imageUrl: null` — a caller that sent bytes meant those bytes.
 * `undefined` means "no change" and `null` (no upload, body-only) means "remove it".
 *
 * @param request - an Express request already through the upload middleware
 */
export const readUploadedImage = (
    request: Pick<
        Request,
        'storedImageUrls' | 'storedThumbnailUrls' | 'quarantinedImageKeys' | 'body'
    >
): RequestImage => {
    /**
     * Read back what the upload middleware recorded, never derived from multer's path: the store
     * CONSTRUCTS these urls, which is what keeps a filesystem separator out of a persisted value
     * and lets the same controller work whether the store answered a local path or a CDN url.
     * `[0]` throughout — these endpoints accept a single image, so extras are ignored.
     */
    const promotedUrl = request.storedImageUrls?.[0];
    const pendingKey = request.quarantinedImageKeys?.[0];

    if (promotedUrl)
        return {
            imageUrl: promotedUrl,
            thumbnailUrl: request.storedThumbnailUrls?.[0],
            pendingImageKey: undefined,
            deleteUpload: () => imageStore.remove(promotedUrl)
        };

    if (pendingKey)
        return {
            imageUrl: uploadConfig().NODE_PENDING_IMAGE_URL,
            thumbnailUrl: uploadConfig().NODE_PENDING_THUMBNAIL_URL,
            pendingImageKey: pendingKey,
            deleteUpload: () => imageStore.removeQuarantined(pendingKey)
        };

    /**
     * This helper is shared by every image-accepting controller, so the "no body at all" guard
     * (express 5 leaves `request.body` unset when no parser matched the content-type) covers all
     * of them at once.
     */
    const bodyImageUrl = bodyRecordOf(request).imageUrl;

    return {
        /**
         * Only the literal `null` ("remove") is honoured. The contract refuses any other body
         * value before a controller runs; a string that got here anyway is dropped rather than
         * trusted, since a client-named path is what lets one record delete another's file.
         */
        imageUrl: bodyImageUrl === null ? null : undefined,
        thumbnailUrl: undefined,
        pendingImageKey: undefined,
        deleteUpload: () => Promise.resolve(false)
    };
};

/**
 * Marks this request's upload as owned by a write that succeeded — so the upload middleware's
 * close hook (`releaseUnclaimedUpload`) leaves it alone. Call it once the row naming the image is
 * saved; a request that never claims, and ends 4xx/5xx, has its upload deleted.
 *
 * @param request - the request the upload middleware ran on
 */
export const claimUpload = (request: Pick<Request, 'uploadClaimed'>): void => {
    request.uploadClaimed = true;
};

/** The image fields a write persists — {@link RequestImage} minus its undo. */
export type ImageChanges = Pick<RequestImage, 'imageUrl' | 'thumbnailUrl' | 'pendingImageKey'>;

/**
 * Run a write with this request's image folded into it, and claim the upload when the write
 * succeeds. A refused or thrown write leaves it unclaimed, so the close hook deletes it.
 *
 * `changedImageUrl` is the validated change-set's own `imageUrl`, used only when no file was
 * uploaded: on a multipart PUT that is the `null` the fill step put there, which an upload in the
 * same request must still win over.
 *
 * @param request - an Express request already through the upload middleware
 * @param changedImageUrl - the change-set's `imageUrl`
 * @param write - the module's write, given the image fields to persist
 * @returns whatever `write` resolved to
 */
export const writeWithUploadedImage = <TResult extends { success: boolean }>(
    request: Parameters<typeof readUploadedImage>[0] & Pick<Request, 'uploadClaimed'>,
    changedImageUrl: null | undefined,
    write: (image: ImageChanges) => Promise<TResult>
): Promise<TResult> => {
    const { imageUrl, thumbnailUrl, pendingImageKey } = readUploadedImage(request);

    return write({
        imageUrl: imageUrl === undefined ? changedImageUrl : imageUrl,
        thumbnailUrl,
        pendingImageKey
    }).then((result) => {
        if (result.success) claimUpload(request);
        return result;
    });
};
