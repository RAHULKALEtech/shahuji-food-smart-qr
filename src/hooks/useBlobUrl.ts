import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/shahujiDb';

export function useBlobUrl(blobId?: string): string | null {
  const media = useLiveQuery(
    async () => (blobId ? db.mediaBlobs.get(blobId) : undefined),
    [blobId]
  );
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!media?.blob) {
      setObjectUrl(null);
      return;
    }
    const url = URL.createObjectURL(media.blob);
    setObjectUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [media]);

  return objectUrl;
}
