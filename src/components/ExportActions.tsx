import { Download, FileSpreadsheet, Loader2, Printer } from 'lucide-react'
import { Button } from './ui'

export function ExportActions({
  onExportCsv,
  onExportExcel,
  onPrint,
  isExporting = false,
  compact = false,
}: {
  onExportCsv: () => void
  onExportExcel: () => void
  onPrint: () => void
  isExporting?: boolean
  compact?: boolean
}) {
  return (
    <div className="export-actions">
      {!compact ? (
        <Button size="sm" variant="secondary" onClick={onExportCsv}>
          <Download size={14} />
          CSV
        </Button>
      ) : null}
      <Button size="sm" variant="secondary" onClick={onExportExcel} disabled={isExporting}>
        {isExporting ? <Loader2 size={14} className="spin" /> : <FileSpreadsheet size={14} />}
        Excel
      </Button>
      <Button size="sm" variant="ghost" onClick={onPrint}>
        <Printer size={14} />
        Print
      </Button>
    </div>
  )
}