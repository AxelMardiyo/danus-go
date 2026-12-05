import Button from "./Button";
import Icon from "./Icon";

interface ExportButtonsProps {
  onExportCsv: () => void;
  onExportXlsx: () => void;
  disabled?: boolean;
  csvDisabled?: boolean;
  xlsxDisabled?: boolean;
  size?: "xs" | "sm" | "md";
}

/** Tombol ekspor terpadu CSV dan XLSX untuk laporan/tabel data. */
export default function ExportButtons({
  onExportCsv,
  onExportXlsx,
  disabled = false,
  csvDisabled = false,
  xlsxDisabled = false,
  size = "xs",
}: ExportButtonsProps) {
  const iconSize = size === "xs" ? 13 : 14;
  return (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      <Button
        type="button"
        variant="outline"
        size={size}
        onClick={onExportCsv}
        disabled={disabled || csvDisabled}
        title="Ekspor ke CSV"
      >
        <Icon name="download" size={iconSize} />
        <span>CSV</span>
      </Button>
      <Button
        type="button"
        variant="secondary"
        size={size}
        onClick={onExportXlsx}
        disabled={disabled || xlsxDisabled}
        title="Ekspor ke Excel (.xlsx)"
      >
        <Icon name="download" size={iconSize} />
        <span>XLSX</span>
      </Button>
    </div>
  );
}
