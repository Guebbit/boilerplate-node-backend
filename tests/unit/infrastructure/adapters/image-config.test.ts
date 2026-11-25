/**
 * @module
 * The image slice's boot check: a deployment on `NODE_MEDIA_DRIVER=s3` refuses to boot without the
 * endpoint and the credentials, and one on `local` asks for nothing.
 */

import { imageConfig } from '@infrastructure/adapters/config';

/** The variables a boot with this environment would refuse, by name. */
const missing = (environment: Record<string, string>) =>
    imageConfig.slice.inspect({ NODE_ENV: 'production', ...environment }).presence;

describe('image config: the media driver', () => {
    it('keeps uploads local, and asks for nothing, when no driver is set', () => {
        expect(missing({})).toEqual([]);
        expect(imageConfig().NODE_MEDIA_DRIVER).toBe('local');
    });

    it('asks for the endpoint and both keys under the s3 driver', () => {
        expect(missing({ NODE_MEDIA_DRIVER: 's3' })).toEqual([
            'NODE_MEDIA_S3_ENDPOINT',
            'NODE_MEDIA_S3_ACCESS_KEY_ID',
            'NODE_MEDIA_S3_SECRET_ACCESS_KEY'
        ]);
    });

    it('reads the selector the way its own field does: trimmed and case-folded', () => {
        expect(missing({ NODE_MEDIA_DRIVER: ' S3 ' })).toHaveLength(3);
    });

    it('accepts a complete s3 set', () => {
        expect(
            missing({
                NODE_MEDIA_DRIVER: 's3',
                NODE_MEDIA_S3_ENDPOINT: 'http://media:3900',
                NODE_MEDIA_S3_ACCESS_KEY_ID: 'GKexample',
                NODE_MEDIA_S3_SECRET_ACCESS_KEY: 'secret'
            })
        ).toEqual([]);
    });

    it('refuses a driver that is neither', () => {
        expect(imageConfig.slice.inspect({ NODE_MEDIA_DRIVER: 'ftp' }).invalid).toHaveLength(1);
    });

    it('defaults the bucket to media and the region to garage', () => {
        const { NODE_MEDIA_S3_BUCKET: bucket, NODE_MEDIA_S3_REGION: region } = imageConfig();

        expect([bucket, region]).toEqual(['media', 'garage']);
    });
});
