export type ReferenceDisplayKind =
  | 'image'
  | 'video'
  | 'pdf'
  | 'word'
  | 'spreadsheet'
  | 'presentation'
  | 'archive'
  | 'other';

function fileLeafExtension(fileNameOrLeaf: string): string {
  const trimmed = fileNameOrLeaf.trim();
  const i = trimmed.lastIndexOf('.');
  if (i <= 0 || i >= trimmed.length - 1) return '';
  return trimmed.slice(i + 1).toLowerCase();
}

/** 去掉正文末尾「参考资料签名链接」附录（旧版发布写入的长 JWT 样式链接） */
export function stripLegacyReferenceSignedUrlAppendix(description: string): string {
  const marker = '\n\n【参考资料下载（签名链接，约 7 天内有效）】';
  const i = description.indexOf(marker);
  if (i !== -1) return description.slice(0, i).trimEnd();
  const fuzzy = '\n\n【参考资料下载（签名链接';
  const j = description.indexOf(fuzzy);
  if (j !== -1) return description.slice(0, j).trimEnd();
  return description;
}

/** 任务详情「任务说明」展示：去掉正文里的参考资料摘要行（与下方结构化附件区块重复） */
export function sanitizeQuestTaskDescriptionForDisplay(description: string): string {
  let d = stripLegacyReferenceSignedUrlAppendix(description);
  d = d.replace(/\n【参考资料】[^\n]*/g, '');
  d = d.replace(/\n\n【阶段周期】[^\n]*/g, '');
  d = d.replace(/\n【阶段周期】[^\n]*/g, '');
  return d.trimEnd();
}

export function inferReferenceDisplayKind(fileName: string, storagePath: string): ReferenceDisplayKind {
  let ext = fileLeafExtension(fileName);
  if (!ext) {
    const leaf = storagePath.split('/').pop() ?? '';
    ext = fileLeafExtension(leaf);
  }

  const image = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp', 'avif', 'heic', 'ico']);
  const video = new Set(['mp4', 'webm', 'mov', 'mkv', 'ogg', 'ogv', 'm4v', 'avi']);
  const spreadsheet = new Set(['xls', 'xlsx', 'csv', 'ods']);
  const presentation = new Set(['ppt', 'pptx', 'key', 'odp']);
  const word = new Set(['doc', 'docx', 'odt', 'rtf']);
  const archive = new Set(['zip', 'rar', '7z', 'gz', 'tgz', 'tar', 'bz2']);

  if (image.has(ext)) return 'image';
  if (video.has(ext)) return 'video';
  if (ext === 'pdf') return 'pdf';
  if (word.has(ext)) return 'word';
  if (spreadsheet.has(ext)) return 'spreadsheet';
  if (presentation.has(ext)) return 'presentation';
  if (archive.has(ext)) return 'archive';
  return 'other';
}

/** 展示名：优先表单里的原名；否则从路径叶子去掉 `uuid_` 前缀 */
export function referenceAttachmentDisplayName(fileName: string, storagePath: string): string {
  const trimmed = fileName?.trim();
  if (trimmed) return trimmed;
  const leaf = storagePath.split('/').pop() ?? '';
  const stripped = leaf.replace(
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}_/i,
    '',
  );
  return stripped || leaf || '未命名文件';
}

export function referenceKindLabel(kind: ReferenceDisplayKind): string {
  switch (kind) {
    case 'image':
      return '图片';
    case 'video':
      return '视频';
    case 'pdf':
      return 'PDF';
    case 'word':
      return 'Word';
    case 'spreadsheet':
      return '表格';
    case 'presentation':
      return '演示文稿';
    case 'archive':
      return '压缩包';
    default:
      return '附件';
  }
}
