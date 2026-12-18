export interface Page {
  id: string;
  fileId: string;
  sourceIndex: number;
  contentType: string;
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
  sizeBytes: number;
  version: number;
  position: number;
  selected: boolean;
}
