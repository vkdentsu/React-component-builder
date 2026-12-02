import PreviewModal from './PreviewModal';

export default function SavedPagePreviewModal({ page, onClose }) {
  const content = page?.contentJson || {};
  const rows = Array.isArray(content.rows)
    ? content.rows
    : Array.isArray(content)
      ? content
      : [];

  return (
    <PreviewModal
      open
      onClose={onClose}
      rowsOverride={rows}
      nameOverride={page?.name || 'Page'}
      globalFontOverride={content.globalFont}
      themeOverride={page?.theme}
    />
  );
}
