import { useState } from "react";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";

const idr = (n: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);
const orgs = [
  ["BEM Fasilkom", "Nadia Rahma", "20 Nov 2026", "APPROVED"],
  ["UKM Basket", "Raka Pratama", "21 Nov 2026", "PENDING"],
  ["Komunitas Rasa", "Citra Putri", "19 Nov 2026", "REJECTED"],
];
const stands = [
  ["Stand BEM Fasilkom", "Makanan & minuman", "Selasar GKB", "OPEN", "0 laporan"],
  ["Stand UKM Basket", "Minuman", "Lapangan basket", "OPEN", "1 laporan"],
  ["Stand Komunitas Rasa", "Makanan", "Kantin FISIP", "NONAKTIF", "2 laporan"],
];
const transactions = [
  ["DG-4821", "Ayu Lestari", "BEM Fasilkom", "Rp13.000", "COMPLETED"],
  ["DG-4819", "Salsa Amalia", "BEM Fasilkom", "Rp21.000", "PAID"],
  ["DG-4817", "Dimas Putra", "UKM Basket", "Rp19.000", "PENDING"],
];
const tone = (status: string) => (status === "APPROVED" || status === "OPEN" || status === "COMPLETED" ? "success" : status === "PENDING" || status === "PAID" ? "warning" : ("danger" as const));
function Metric({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <Card>
      <p className="text-xs text-text-muted">{label}</p>
      <p className="mt-2 font-[Poppins] text-xl font-semibold">{value}</p>
      {note && <p className="mt-2 text-[11px] text-text-muted">{note}</p>}
    </Card>
  );
}
function Overlay({ title, subtitle, children, onClose, footer }: { title: string; subtitle?: string; children: React.ReactNode; onClose: () => void; footer?: React.ReactNode }) {
  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-[70] flex items-center justify-center bg-[#172a25]/35 p-4 backdrop-blur-[2px]" onClick={onClose}>
      <div className="w-full max-w-[430px] rounded-[24px] border border-[#e8e6df] bg-[#fffefa] p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-end">
          <button type="button" className="text-sm font-semibold text-[#172a25]" onClick={onClose}>
            Tutup ×
          </button>
        </div>
        <h2 className="mt-3 font-[Poppins] text-xl font-semibold leading-tight text-[#172a25]">{title}</h2>
        {subtitle && <p className="mt-2 text-sm leading-5 text-[#6b716e]">{subtitle}</p>}
        <div className="mt-4 space-y-4 text-sm text-[#172a25]">{children}</div>
        {footer && <div className="mt-5 space-y-2">{footer}</div>}
      </div>
    </div>
  );
}
function ContextNote({ children, tone = "sage" }: { children: React.ReactNode; tone?: "sage" | "warning" | "danger" }) {
  const colors = tone === "warning" ? "bg-[#fff0d8] text-[#80551b]" : tone === "danger" ? "bg-[#ffede8] text-[#9b4b35]" : "bg-[#dcebe4] text-[#5b7167]";
  return <div className={`rounded-xl p-3 text-xs leading-5 ${colors}`}>{children}</div>;
}
function Table({ headings, rows, actions }: { headings: string[]; rows: string[][]; actions?: (row: string[]) => React.ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="min-w-[760px] w-full text-left text-sm">
        <thead className="bg-surface-low text-xs text-text-muted">
          <tr>
            {headings.map((h) => (
              <th key={h} className="px-5 py-3 font-semibold">
                {h}
              </th>
            ))}
            {actions && <th className="px-5 py-3">Aksi</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={`${r[0]}-${i}`} className="border-t border-border">
              <td className="px-5 py-3 font-semibold">{r[0]}</td>
              {r.slice(1, -1).map((c, j) => (
                <td key={j} className="px-5 py-3 text-text-secondary">
                  {c}
                </td>
              ))}
              <td className="px-5 py-3">
                <Badge variant={tone(r.at(-1) ?? "")}>{r.at(-1)}</Badge>
              </td>
              {actions && <td className="px-5 py-3">{actions(r)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function AdminOverviewPage() {
  const weekly = [
    { day: "Sen", value: 42, amount: "Rp1,2 jt" },
    { day: "Sel", value: 52, amount: "Rp1,5 jt" },
    { day: "Rab", value: 39, amount: "Rp1,1 jt" },
    { day: "Kam", value: 64, amount: "Rp1,8 jt" },
    { day: "Jum", value: 67, amount: "Rp1,9 jt" },
    { day: "Sab", value: 76, amount: "Rp2,2 jt" },
    { day: "Min", value: 94, amount: "Rp2,8 jt" },
  ];
  const pickupStats = [
    ["Stand aktif", "15", false],
    ["Stand ditinjau", "6", false],
    ["Laporan", "3", true],
    ["Pickup hari ini", "54", true],
    ["Menunggu pickup", "9", false],
    ["Selesai", "38", false],
  ] as const;

  return (
    <section className="space-y-5 text-text-primary">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-text-muted">Admin / Ringkasan</p>
          <h1 className="mt-2 font-[Poppins] text-2xl font-semibold tracking-tight">Ringkasan platform</h1>
          <p className="mt-1 text-sm text-text-muted">Gambaran operasional DanusGo dan aktivitas kampus hari ini.</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-2 rounded-full bg-[#e4f3e9] px-3 py-1.5 text-xs font-semibold text-[#28764b]">
            <span className="h-2 w-2 rounded-full bg-[#38a169]" />
            Sistem online
          </span>
          <Button variant="secondary" size="sm">
            Ekspor ringkasan
          </Button>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="min-h-[104px] border border-[#e8e6df] bg-white">
          <div className="flex items-start justify-between">
            <p className="text-xs text-text-muted">GMV hari ini</p>
            <span className="rounded-md bg-[#e5f2ec] px-2 py-1 text-[10px] font-semibold text-[#397b61]">+12%</span>
          </div>
          <p className="mt-2 font-[Poppins] text-2xl font-semibold">{idr(684000)}</p>
          <p className="mt-1 text-[11px] text-text-muted">Dibandingkan hari sebelumnya</p>
        </Card>
        <Card className="min-h-[104px] border border-[#e8e6df] bg-white">
          <p className="text-xs text-text-muted">Organisasi aktif</p>
          <p className="mt-2 font-[Poppins] text-2xl font-semibold">24</p>
          <p className="mt-1 text-[11px] text-text-muted">2 menunggu persetujuan</p>
        </Card>
        <Card className="min-h-[104px] border border-[#e8e6df] bg-white">
          <p className="text-xs text-text-muted">Transaksi hari ini</p>
          <p className="mt-2 font-[Poppins] text-2xl font-semibold">1.420 transaksi</p>
          <p className="mt-1 text-[11px] text-text-muted">+8% dari minggu lalu</p>
        </Card>
        <Card className="min-h-[104px] border border-[#e8e6df] bg-white">
          <p className="text-xs text-text-muted">Menunggu pickup</p>
          <p className="mt-2 font-[Poppins] text-2xl font-semibold">9</p>
          <p className="mt-1 text-[11px] text-text-muted">Perlu dipantau admin</p>
        </Card>
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
        <Card className="border border-[#e8e6df] bg-white">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-[Poppins] text-sm font-semibold">Transaksi 7 hari terakhir</h2>
              <p className="mt-1 text-xs text-text-muted">Ringkasan volume transaksi per hari</p>
            </div>
            <span className="rounded-lg bg-[#f5f4ef] px-3 py-1.5 text-xs text-text-secondary">Minggu ini⌄</span>
          </div>
          <div className="mt-5 flex h-[155px] items-end gap-3 border-b border-[#e9e7e0] px-1">
            {weekly.map((item, i) => (
              <div key={item.day} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                <span className="text-[9px] text-text-muted">{item.amount}</span>
                <div className={`w-full max-w-[58px] rounded-t-md ${i === 6 ? "bg-[#172a25]" : "bg-[#d8e8e1]"}`} style={{ height: `${item.value}%` }} title={`${item.day}: ${item.amount}`} />
                <span className="pb-2 text-[10px] text-text-muted">{item.day}</span>
              </div>
            ))}
          </div>
        </Card>
        <div className="space-y-4">
          <Card className="border border-[#172a25] bg-[#172a25] text-white">
            <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#b8d0c5]">Perlu tindakan</p>
            <h2 className="mt-2 font-[Poppins] text-lg font-semibold leading-snug">Organisasi baru menunggu persetujuan</h2>
            <p className="mt-2 text-xs leading-5 text-[#d1ddd7]">2 organisasi perlu ditinjau agar dapat mulai berjualan.</p>
            <Button variant="secondary" size="sm" className="mt-4 w-full">
              Tinjau pengajuan →
            </Button>
          </Card>
          <Card className="border border-[#e8e6df] bg-white">
            <h2 className="font-[Poppins] text-sm font-semibold">Jam pengambilan tersibuk</h2>
            <p className="mt-1 text-xs text-text-muted">Ringkasan operasional pickup</p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {pickupStats.map(([label, value, dark]) => (
                <div key={label} className={`rounded-lg p-3 ${dark ? "bg-[#172a25] text-white" : "bg-[#e3eee8] text-[#172a25]"}`}>
                  <p className="text-[9px] leading-3 opacity-75">{label}</p>
                  <p className="mt-1 font-[Poppins] text-lg font-semibold">{value}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
      <Card className="border border-[#e8e6df] bg-white p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e9e7e0] px-5 py-4">
          <div>
            <h2 className="font-[Poppins] text-sm font-semibold">Rekap organisasi</h2>
            <p className="mt-1 text-xs text-text-muted">Status verifikasi dan aktivitas organisasi</p>
          </div>
          <Button variant="secondary" size="sm">
            Kelola organisasi →
          </Button>
        </div>
        <Table
          headings={["Organisasi", "Penanggung jawab", "GMV hari ini", "Aktivitas", "Status"]}
          rows={[
            ["BEM Fasilkom", "Nadia Rahma", "Rp2.450.000", "Live · 2 stand", "APPROVED"],
            ["HMJ TI", "Ayu Lestari", "Rp1.820.000", "Live · 1 stand", "APPROVED"],
            ["UKM Basket", "Raka Pratama", "Rp320.000", "Tinjau dokumen", "PENDING"],
          ]}
        />
      </Card>
    </section>
  );
}
export function AdminOrganizationsPage() {
  const [modal, setModal] = useState<string | null>(null);
  const [mode, setMode] = useState<"review" | "approve" | "reject" | "guide">("review");
  const [reason, setReason] = useState("Dokumen SK tidak terbaca. Unggah ulang dokumen yang lebih jelas.");
  const [notice, setNotice] = useState("");
  const close = () => setModal(null);
  return (
    <section>
      <div className="flex flex-wrap justify-between gap-4">
        <div>
          <h1 className="font-[Poppins] text-2xl font-semibold">Persetujuan organisasi</h1>
          <p className="mt-2 text-sm text-text-muted">Tinjau dokumen dan status verifikasi organisasi.</p>
        </div>
        <Button
          variant="secondary"
          onClick={() => {
            setMode("guide");
            setModal("Panduan verifikasi");
          }}
        >
          Panduan verifikasi
        </Button>
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Metric label="Menunggu" value="2" />
        <Metric label="Disetujui" value="12" />
        <Metric label="Perlu perbaikan" value="1" />
      </div>
      <Card className="mt-6" padding="none">
        <div className="flex flex-wrap gap-3 border-b border-border p-4">
          <input placeholder="Cari organisasi" className="min-h-11 flex-1 rounded-xl border border-border px-4 text-sm" />
          <Button variant="secondary">Status: semua</Button>
        </div>
        <Table
          headings={["Organisasi", "Penanggung jawab", "Tanggal", "Status"]}
          rows={orgs}
          actions={(row) => (
            <Button
              size="sm"
              onClick={() => {
                setModal(row[0]);
                setMode("review");
              }}
            >
              Tinjau
            </Button>
          )}
        />
      </Card>
      {modal && (
        <Overlay
          title={mode === "guide" ? "Panduan verifikasi" : mode === "approve" ? "Konfirmasi persetujuan" : mode === "reject" ? "Konfirmasi penolakan" : "Tinjau organisasi"}
          subtitle={
            mode === "guide"
              ? "Standar peninjauan organisasi DanusGo"
              : mode === "approve"
                ? "Organisasi kini dapat membuka stand dan menerima pesanan."
                : mode === "reject"
                  ? "Organisasi dapat mengajukan ulang setelah memperbaiki dokumen."
                  : "Pastikan informasi dan dokumen sudah sesuai."
          }
          onClose={close}
          footer={
            mode === "guide" ? (
              <Button fullWidth onClick={close}>
                Saya mengerti
              </Button>
            ) : mode === "approve" ? (
              <>
                <ContextNote>Pastikan SK kepengurusan aktif, identitas penanggung jawab cocok, dan tujuan dana jelas.</ContextNote>
                <Button
                  fullWidth
                  onClick={() => {
                    setNotice(`${modal} disetujui (mode prototipe).`);
                    close();
                  }}
                >
                  Setujui organisasi
                </Button>
                <Button variant="secondary" fullWidth onClick={close}>
                  Kembali tinjau
                </Button>
              </>
            ) : mode === "reject" ? (
              <>
                <Button
                  variant="danger"
                  fullWidth
                  onClick={() => {
                    setNotice(`${modal} ditolak dengan alasan (mode prototipe).`);
                    close();
                  }}
                >
                  Konfirmasi penolakan
                </Button>
                <Button variant="secondary" fullWidth onClick={close}>
                  Batalkan
                </Button>
              </>
            ) : (
              <>
                <Button fullWidth onClick={() => setMode("approve")}>
                  Setujui organisasi
                </Button>
                <Button variant="danger" fullWidth onClick={() => setMode("reject")}>
                  Tolak dengan alasan
                </Button>
              </>
            )
          }
        >
          {mode === "guide" ? (
            <>
              <p>01&nbsp; Cek SK kepengurusan aktif</p>
              <p>02&nbsp; Cocokkan identitas penanggung jawab</p>
              <p>03&nbsp; Periksa proposal & tujuan dana</p>
              <p>04&nbsp; Setujui atau berikan alasan penolakan</p>
              <ContextNote>Jangan meminta data pribadi di luar kebutuhan verifikasi organisasi.</ContextNote>
            </>
          ) : (
            <>
              <h3 className="font-semibold">{modal}</h3>
              <Badge variant="warning">PENDING</Badge>
              <p className="whitespace-pre-line leading-6 text-[#6b716e]">
                SK kepengurusan 2026 · Terlampir{`\n`}Proposal kegiatan · Terlampir{`\n`}Email kampus · Terverifikasi
              </p>
              {mode === "reject" && (
                <label className="block text-xs font-semibold">
                  Alasan penolakan
                  <textarea value={reason} onChange={(e) => setReason(e.target.value)} className="mt-2 min-h-24 w-full rounded-xl border border-[#e8e6df] p-3 text-sm font-normal" />
                </label>
              )}
            </>
          )}
        </Overlay>
      )}
      {notice && <ContextNote>{notice}</ContextNote>}
    </section>
  );
}
export function AdminStandsPage() {
  const [modal, setModal] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  return (
    <section>
      <div>
        <h1 className="font-[Poppins] text-2xl font-semibold">Moderasi stand</h1>
        <p className="mt-2 text-sm text-text-muted">Tinjau stand aktif dan laporan pembeli.</p>
      </div>
      <Card className="mt-6 bg-[#ffede8]">
        <strong className="font-[Poppins]">Perlu perhatian</strong>
        <p className="mt-1 text-sm text-text-secondary">Terdapat 3 laporan pembeli yang harus ditinjau.</p>
        <Button size="sm" variant="secondary" className="mt-3" onClick={() => setModal("Laporan pembeli")}>
          Lihat laporan (3)
        </Button>
      </Card>
      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <Metric label="Stand aktif" value="15" />
        <Metric label="Laporan terbuka" value="3" />
        <Metric label="Dinonaktifkan" value="1" />
      </div>
      <Card className="mt-6" padding="none">
        <Table
          headings={["Stand / organisasi", "Jenis jualan", "Lokasi pickup", "Status", "Laporan"]}
          rows={stands.map((s) => [s[0], s[1], s[2], s[3], s[4]])}
          actions={(row) => (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setModal(row[0]);
              }}
            >
              Moderasi
            </Button>
          )}
        />
      </Card>
      {modal && (
        <Overlay
          title={modal === "Laporan pembeli" ? "Laporan pembeli" : "Stand dinonaktifkan"}
          subtitle={modal === "Laporan pembeli" ? "3 laporan · Tinjau sebelum mengambil tindakan." : "Konfirmasi tindakan moderasi."}
          onClose={() => setModal(null)}
          footer={
            modal === "Laporan pembeli" ? (
              <Button fullWidth onClick={() => setModal("UKM Basket")}>
                Tinjau UKM Basket
              </Button>
            ) : (
              <>
                <Button
                  fullWidth
                  onClick={() => {
                    setNotice(`${modal} dinonaktifkan dalam mode tampilan.`);
                    setModal(null);
                  }}
                >
                  Konfirmasi nonaktifkan
                </Button>
                <Button variant="secondary" fullWidth onClick={() => setModal(null)}>
                  Batalkan
                </Button>
              </>
            )
          }
        >
          <>
            {modal === "Laporan pembeli" ? (
              <>
                <strong>UKM Basket · 1 laporan</strong>
                <p>Informasi jadwal pickup tidak sesuai dengan waktu di etalase.</p>
                <ContextNote tone="warning">Prioritaskan laporan keamanan pangan dan informasi menu yang tidak sesuai.</ContextNote>
                <strong>Komunitas Rasa · 2 laporan</strong>
                <p>Informasi bahan makanan dan kontak panitia perlu diperjelas.</p>
              </>
            ) : (
              <>
                <Badge variant="danger">NONAKTIF</Badge>
                <ContextNote tone="warning">Pesanan baru dihentikan. Pesanan yang sudah dibayar tetap harus diselesaikan.</ContextNote>
              </>
            )}
          </>
        </Overlay>
      )}
      {notice && (
        <div className="mt-4">
          <ContextNote>{notice}</ContextNote>
        </div>
      )}
    </section>
  );
}
export function AdminTransactionsPage() {
  const [selected, setSelected] = useState<string[] | null>(null);
  return (
    <section>
      <div>
        <h1 className="font-[Poppins] text-2xl font-semibold">Transaksi platform</h1>
        <p className="mt-2 text-sm text-text-muted">Rekonsiliasi pembayaran dan pengambilan pesanan.</p>
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-4">
        <Metric label="GMV hari ini" value={idr(684000)} />
        <Metric label="Biaya layanan" value={idr(43000)} />
        <Metric label="Pembayaran pending" value="5" />
        <Metric label="Rasio selesai" value="96,4%" note="7 hari terakhir" />
      </div>
      <Card className="mt-6" padding="none">
        <div className="flex flex-wrap gap-3 border-b border-border p-4">
          <input placeholder="Cari pesanan atau pembeli" className="min-h-11 flex-1 rounded-xl border border-border px-4 text-sm" />
          <Button variant="secondary">Ekspor transaksi</Button>
        </div>
        <Table
          headings={["ID pesanan", "Pembeli", "Organisasi", "Total", "Status"]}
          rows={transactions}
          actions={(row) => (
            <Button size="sm" variant="secondary" onClick={() => setSelected(row)}>
              Detail
            </Button>
          )}
        />
      </Card>
      <Card className="mt-6 bg-brand-container">
        <strong className="font-[Poppins]">Rekonsiliasi pembayaran</strong>
        <p className="mt-1 text-sm text-text-secondary">Total pembayaran termasuk biaya layanan Rp1.000 per transaksi.</p>
      </Card>
      {selected && (
        <Overlay
          title="Detail transaksi"
          subtitle="Rekonsiliasi pembayaran & pengambilan"
          onClose={() => setSelected(null)}
          footer={
            <Button fullWidth onClick={() => setSelected(null)}>
              Tutup transaksi
            </Button>
          }
        >
          <p className="font-[Poppins] text-lg font-semibold">#DG-2026-{selected[0].replace("DG-", "")}</p>
          <p className="font-semibold">{selected[1]}</p>
          <p>{selected[2]}</p>
          <p className="font-[Poppins] text-2xl font-semibold">{selected[3]}</p>
          <Badge variant="success">{selected[4] === "COMPLETED" ? "APPROVED" : selected[4]}</Badge>
          <ContextNote>Total pembayaran sudah termasuk biaya layanan Rp1.000.</ContextNote>
        </Overlay>
      )}
    </section>
  );
}
export function AdminSettingsPage() {
  const [modal, setModal] = useState<"saved" | "qris" | null>(null);
  return (
    <section>
      <div className="flex flex-wrap justify-between gap-4">
        <div>
          <h1 className="font-[Poppins] text-2xl font-semibold">Pengaturan platform</h1>
          <p className="mt-2 text-sm text-text-muted">Kebijakan operasional DanusGo di lingkungan kampus.</p>
        </div>
        <Button
          onClick={() => {
            setModal("saved");
          }}
        >
          Simpan perubahan
        </Button>
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <h2 className="font-[Poppins] text-xl font-semibold">Identitas kampus</h2>
          <label className="mt-5 block text-sm font-semibold">
            Nama kampus
            <input defaultValue="UPN Veteran Jawa Timur" className="mt-2 min-h-11 w-full rounded-xl border border-border px-4 font-normal" />
          </label>
          <label className="mt-4 block text-sm font-semibold">
            Biaya layanan / transaksi
            <input defaultValue="Rp1.000" className="mt-2 min-h-11 w-full rounded-xl border border-border px-4 font-normal" />
          </label>
          <h3 className="mt-6 font-[Poppins] font-semibold">Pembayaran & biaya</h3>
          <Button variant="secondary" fullWidth className="mt-3" onClick={() => setModal("qris")}>
            QRIS · Pengaturan pembayaran
          </Button>
        </Card>
        <div className="space-y-6">
          <Card>
            <h2 className="font-[Poppins] text-xl font-semibold">Operasional pickup</h2>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <label className="text-xs font-semibold">
                Mulai
                <input defaultValue="10.00" className="mt-2 min-h-11 w-full rounded-xl border border-border px-4" />
              </label>
              <label className="text-xs font-semibold">
                Selesai
                <input defaultValue="15.00" className="mt-2 min-h-11 w-full rounded-xl border border-border px-4" />
              </label>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <label className="text-xs font-semibold">
                Durasi slot
                <input defaultValue="30 menit" className="mt-2 min-h-11 w-full rounded-xl border border-border px-4" />
              </label>
              <label className="text-xs font-semibold">
                Kapasitas / slot
                <input defaultValue="40 pesanan" className="mt-2 min-h-11 w-full rounded-xl border border-border px-4" />
              </label>
            </div>
          </Card>
          <Card className="bg-brand-container">
            <h2 className="font-[Poppins] font-semibold">Verifikasi organisasi</h2>
            <p className="mt-2 text-sm text-text-secondary">SK kepengurusan dan proposal wajib diperiksa sebelum disetujui.</p>
            <Button variant="secondary" fullWidth className="mt-5">
              ✓ Persetujuan admin wajib
            </Button>
          </Card>
          <Card>
            <h2 className="font-[Poppins] font-semibold">Lindungi data mahasiswa.</h2>
            <p className="mt-2 text-sm text-text-muted">Akses transaksi hanya untuk admin berwenang. Setiap perubahan kebijakan tercatat di audit aktivitas.</p>
          </Card>
        </div>
      </div>
      {modal === "saved" && (
        <Overlay
          title="Pengaturan tersimpan ✓"
          subtitle="Contoh konfirmasi pengaturan platform."
          onClose={() => setModal(null)}
          footer={
            <Button fullWidth onClick={() => setModal(null)}>
              Kembali ke pengaturan
            </Button>
          }
        >
          <ContextNote>Mode prototipe memperlihatkan alur penyimpanan. Kebijakan produksi tidak diubah.</ContextNote>
        </Overlay>
      )}
      {modal === "qris" && (
        <Overlay
          title="QRIS aktif"
          subtitle="Metode pembayaran platform"
          onClose={() => setModal(null)}
          footer={
            <Button fullWidth onClick={() => setModal(null)}>
              Selesai
            </Button>
          }
        >
          <Badge variant="success">OPEN</Badge>
          <p>Biaya layanan: Rp1.000 / transaksi</p>
          <p>Batas pembayaran: 15 menit</p>
        </Overlay>
      )}
    </section>
  );
}
