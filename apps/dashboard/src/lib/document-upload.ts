import type { Document } from "@openvapi/sdk";

import { api } from "@/lib/api";

// PUT a File to a presigned URL with upload progress via XHR (fetch can't
// report request-body progress in browsers).
function putWithProgress(
  url: string,
  file: File,
  onProgress?: (fraction: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    if (file.type) xhr.setRequestHeader("Content-Type", file.type);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(e.loaded / e.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error(`Upload failed: ${xhr.status} ${xhr.statusText}`));
    };
    xhr.onerror = () => reject(new Error("Upload failed: network error"));
    xhr.send(file);
  });
}

// Full presigned ingest flow:
//   1. POST /documents/upload-url -> { document_id, upload_url, key }
//   2. PUT the file bytes to upload_url (with progress)
//   3. POST /documents/{id}/ingest to start chunking/embedding
export async function uploadDocument(
  knowledgeBaseId: string,
  file: File,
  onProgress?: (fraction: number) => void,
): Promise<Document> {
  const { document_id, upload_url } = await api.documents.uploadUrl({
    knowledge_base_id: knowledgeBaseId,
    filename: file.name,
    content_type: file.type || "application/octet-stream",
  });
  await putWithProgress(upload_url, file, onProgress);
  onProgress?.(1);
  return api.documents.ingest(document_id);
}
