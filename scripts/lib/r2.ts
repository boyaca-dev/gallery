import { HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

export interface R2Like {
  send(command: unknown): Promise<any>;
}

export interface R2Env {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
}

export const CACHE_CONTROL = 'public, max-age=31536000, immutable';

export function createR2Client(env: R2Env): S3Client {
  return new S3Client({
    region: 'auto',
    endpoint: `https://${env.accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: env.accessKeyId, secretAccessKey: env.secretAccessKey },
  });
}

function isNotFound(err: any): boolean {
  return err?.$metadata?.httpStatusCode === 404 || err?.name === 'NotFound';
}

export async function uploadIfMissing(
  client: R2Like,
  bucket: string,
  key: string,
  body: Buffer,
  meta: { contentType: string; contentDisposition?: string },
): Promise<'uploaded' | 'skipped'> {
  try {
    const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    if (head?.ContentLength === body.length) return 'skipped';
  } catch (err) {
    if (!isNotFound(err)) throw err;
  }
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: meta.contentType,
      CacheControl: CACHE_CONTROL,
      ...(meta.contentDisposition ? { ContentDisposition: meta.contentDisposition } : {}),
    }),
  );
  return 'uploaded';
}
