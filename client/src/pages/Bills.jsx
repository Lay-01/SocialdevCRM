import { useEffect, useMemo, useState } from "react";
import {
  PageHeader,
  Card,
  Button,
  Input,
  Select,
  Textarea,
  Modal,
  Badge,
  EmptyState,
  useToast,
} from "@/components/ui";
import {
  listBills,
  createBill,
  updateBill,
  deleteBill,
  computeBillTotals,
} from "@/services/bills";
import { downloadBillPdf, downloadBillWord, shareBillPdf } from "@/lib/billExport";
import { formatCurrency, formatDate } from "@/lib/utils";
import { usePageTitle } from "@/lib/hooks";
import { getUpiId } from "@/services/upi";
import AmountQrMaker from "@/components/billing/AmountQrMaker";
import AmountQrDialog from "@/components/billing/AmountQrDialog";
import {
  Plus,
  Receipt,
  Download,
  Share2,
  Pencil,
  Trash2,
  Upload,
  X,
  FileText,
} from "lucide-react";
import { usePermissions } from "@/lib/permissions";

const newItem = () => ({ id: `itm_${Math.random().toString(36).slice(2, 8)}`, service: "", cost: "" });

const emptyForm = () => ({
  date: new Date().toISOString().slice(0, 10),
  orgName: "",
  orgLogo: "",
  clientName: "",
  clientPhone: "",
  clientEmail: "",
  items: [newItem()],
  taxPercent: "",
  extraCharges: "",
  paymentMode: "upi",
  upiId: "",
  upiQr: "",
  qrAmount: "",
  bank: { accountName: "", accountNumber: "", ifsc: "", bankName: "" },
  notes: "",
});

export default function Bills() {
  usePageTitle("Bill Maker");
  const toast = useToast();

  const { can } = usePermissions();

  const [bills, setBills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [qrGuidance, setQrGuidance] = useState(null);
  const [qrDialogOpen, setQrDialogOpen] = useState(false);

  function load() {
    setLoading(true);
    listBills()
      .then((data) => setBills(data || []))
      .catch((error) => toast.error(error?.message ?? "Failed to load bills"))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const totals = useMemo(() => computeBillTotals(form), [form]);

  function openCreate() {
    setEditingId(null);
    setForm(emptyForm());
    setErrors({});
    setOpen(true);
  }

  function openEdit(bill) {
    setEditingId(bill.id);
    setForm({
      date: bill.date || new Date().toISOString().slice(0, 10),
      orgName: bill.orgName || "",
      orgLogo: bill.orgLogo || "",
      clientName: bill.clientName || "",
      clientPhone: bill.clientPhone || "",
      clientEmail: bill.clientEmail || "",
      items: (bill.items || []).map((item) => ({
        id: item.id,
        service: item.service,
        cost: String(item.cost ?? ""),
      })),
      taxPercent: String(bill.taxPercent ?? ""),
      extraCharges: String(bill.extraCharges ?? ""),
      paymentMode: bill.paymentMode || "upi",
      upiId: bill.upiId || "",
      upiQr: bill.upiQr || "",
      qrAmount: bill.qrAmount || "",
      bank: {
        accountName: bill.bank?.accountName || "",
        accountNumber: bill.bank?.accountNumber || "",
        ifsc: bill.bank?.ifsc || "",
        bankName: bill.bank?.bankName || "",
      },
      notes: bill.notes || "",
    });
    setErrors({});
    setOpen(true);
  }

  function updateItem(id, patch) {
    setForm((current) => ({
      ...current,
      items: current.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  }

  function addItem() {
    setForm((current) => ({ ...current, items: [...current.items, newItem()] }));
  }

  function removeItem(id) {
    setForm((current) => ({
      ...current,
      items: current.items.length > 1 ? current.items.filter((item) => item.id !== id) : current.items,
    }));
  }

  function handleQrChange(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error("QR image is too large (max 2 MB).");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setForm((current) => ({ ...current, upiQr: String(reader.result || ""), qrAmount: "" }));
    };
    reader.readAsDataURL(file);
  }

  function handleLogoChange(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Logo image is too large (max 2 MB).");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setForm((current) => ({ ...current, orgLogo: String(reader.result || "") }));
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = {};
    if (!form.date) nextErrors.date = "Date is required.";
    if (!form.items.length || form.items.some((item) => !item.service.trim())) {
      nextErrors.items = "Every service needs a name.";
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const payload = {
      date: form.date,
      orgName: form.orgName,
      orgLogo: form.orgLogo,
      clientName: form.clientName,
      clientPhone: form.clientPhone,
      clientEmail: form.clientEmail,
      items: form.items.map((item) => ({ id: item.id, service: item.service, cost: Number(item.cost) || 0 })),
      taxPercent: Number(form.taxPercent) || 0,
      extraCharges: Number(form.extraCharges) || 0,
      paymentMode: form.paymentMode,
      upiId: form.upiId,
      upiQr: form.upiQr,
      qrAmount: form.qrAmount,
      bank: form.bank,
      notes: form.notes,
    };

    setSaving(true);
    try {
      if (editingId) {
        await updateBill(editingId, payload);
        toast.success("Bill updated");
      } else {
        await createBill(payload);
        toast.success("Bill created");
      }
      setOpen(false);
      load();
    } catch (error) {
      setErrors({ submit: error?.message ?? "Failed to save bill" });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(bill) {
    if (!window.confirm(`Delete bill ${bill.number}?`)) return;
    try {
      await deleteBill(bill.id);
      setBills((current) => current.filter((item) => item.id !== bill.id));
      toast.success("Bill deleted");
    } catch (error) {
      toast.error(error?.message ?? "Failed to delete bill");
    }
  }

  function handleAddAmountQr() {
    const saved = getUpiId();
    if (!saved) {
      setQrGuidance("No UPI ID saved yet. Save your UPI ID in the Amount QR Maker below, then click again.");
      return;
    }
    setQrGuidance(null);
    setQrDialogOpen(true);
  }

  async function runExport(bill, kind) {
    setBusyId(bill.id);
    try {
      if (kind === "pdf") {
        await downloadBillPdf(bill);
        toast.success("PDF downloaded");
      } else if (kind === "word") {
        downloadBillWord(bill);
        toast.success("Word document downloaded");
      } else if (kind === "share") {
        const result = await shareBillPdf(bill);
        if (result === "shared") toast.success("Bill shared");
        else if (result === "downloaded") toast.info("Sharing isn't supported here — PDF downloaded instead.");
      }
    } catch (error) {
      toast.error(error?.message ?? "Export failed");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <PageHeader
        title="Bill Maker"
        description="Create bills with any number of services, tax, extra charges and UPI or bank payment details. Download or share as PDF / Word."
        actions={
          <Button
            onClick={openCreate}
            disabled={!can("bills", "write")}
          >
            <Plus size={16} /> New Bill
          </Button>
        }
      />

      <Card>
        {loading ? (
          <div className="p-8">
            <div className="animate-pulse space-y-3">
              <div className="h-10 rounded bg-slate-100" />
              <div className="h-10 rounded bg-slate-100" />
            </div>
          </div>
        ) : bills.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title="No bills yet"
            description="Create your first bill — add services, tax and payment details, then download or share it."
          />
        ) : (
          <ul className="divide-y divide-slate-100">
            {bills.map((bill) => {
              const billTotals = computeBillTotals(bill);
              return (
                <li key={bill.id} className="flex flex-wrap items-center gap-3 p-4">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500">
                    <FileText size={18} aria-hidden="true" />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-semibold text-slate-900">{bill.number}</p>
                      <Badge color={bill.paymentMode === "bank" ? "slate" : "emerald"}>
                        {bill.paymentMode === "bank" ? "Bank" : "UPI"}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-500">
                      {bill.clientName || "Customer"} · {formatDate(bill.date)} ·{" "}
                      {(bill.items || []).length} service{(bill.items || []).length === 1 ? "" : "s"}
                    </p>
                  </div>

                  <p className="tabular-nums text-sm font-semibold text-slate-900">
                    {formatCurrency(billTotals.total)}
                  </p>

                  <div className="flex flex-wrap items-center gap-1">
                    <Button size="sm" variant="secondary" onClick={() => runExport(bill, "pdf")} disabled={busyId === bill.id}>
                      <Download size={13} /> PDF
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => runExport(bill, "word")} disabled={busyId === bill.id}>
                      <Download size={13} /> Word
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => runExport(bill, "share")} disabled={busyId === bill.id}>
                      <Share2 size={13} /> Share
                    </Button>
                    <Button size="sm" variant="ghost" disabled={!can("bills", "write")} onClick={() => openEdit(bill)} aria-label="Edit bill">
                      <Pencil size={13} />
                    </Button>
                    <Button size="sm" variant="ghost" disabled={!can("bills", "delete")} onClick={() => handleDelete(bill)} aria-label="Delete bill">
                      <Trash2 size={13} />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <AmountQrMaker />

      <Modal
        isOpen={open}
        onClose={() => (saving ? null : setOpen(false))}
        title={editingId ? "Edit Bill" : "New Bill"}
        size="2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          {errors.submit ? (
            <div className="rounded-lg bg-slate-100 p-3 text-sm text-slate-900 ring-1 ring-slate-300">{errors.submit}</div>
          ) : null}

          {/* Organization */}
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Organization</p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Organization name"
                value={form.orgName}
                onChange={(event) => setForm({ ...form, orgName: event.target.value })}
                placeholder="e.g. The Social Dev"
              />
              <div className="space-y-1">
                <p className="text-xs font-medium text-slate-500">Logo (optional)</p>
                {form.orgLogo ? (
                  <div className="flex items-center gap-3">
                    <img src={form.orgLogo} alt="Organization logo" className="h-14 w-14 rounded-lg bg-white object-contain ring-1 ring-slate-200" />
                    <Button type="button" size="sm" variant="ghost" onClick={() => setForm({ ...form, orgLogo: "" })}>
                      <X size={13} /> Remove
                    </Button>
                  </div>
                ) : (
                  <label className="flex h-14 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-100 text-xs text-slate-500 hover:bg-slate-200">
                    <Upload size={15} /> Upload logo
                    <input type="file" accept="image/*" className="hidden" onChange={handleLogoChange} />
                  </label>
                )}
              </div>
            </div>
          </div>

          {/* Client + date */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Bill to (client / business)"
              value={form.clientName}
              onChange={(event) => setForm({ ...form, clientName: event.target.value })}
              placeholder="e.g. ABC Corp"
            />
            <Input
              label="Date"
              type="date"
              required
              value={form.date}
              onChange={(event) => setForm({ ...form, date: event.target.value })}
              error={errors.date}
            />
            <Input
              label="Phone"
              value={form.clientPhone}
              onChange={(event) => setForm({ ...form, clientPhone: event.target.value })}
              placeholder="Optional"
            />
            <Input
              label="Email"
              type="email"
              value={form.clientEmail}
              onChange={(event) => setForm({ ...form, clientEmail: event.target.value })}
              placeholder="Optional"
            />
          </div>

          {/* Services */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Services</p>
              <Button type="button" size="sm" variant="secondary" onClick={addItem}>
                <Plus size={13} /> Add service
              </Button>
            </div>
            {errors.items ? <p className="text-xs font-medium text-slate-900">{errors.items}</p> : null}
            <div className="space-y-2">
              {form.items.map((item, index) => (
                <div key={item.id} className="flex items-end gap-2">
                  <div className="flex-1">
                    <Input
                      label={index === 0 ? "Service name" : undefined}
                      hideLabel={index !== 0}
                      value={item.service}
                      onChange={(event) => updateItem(item.id, { service: event.target.value })}
                      placeholder="e.g. Website Development"
                    />
                  </div>
                  <div className="w-32">
                    <Input
                      label={index === 0 ? "Cost (₹)" : undefined}
                      hideLabel={index !== 0}
                      type="number"
                      min="0"
                      step="any"
                      value={item.cost}
                      onChange={(event) => updateItem(item.id, { cost: event.target.value })}
                      placeholder="0"
                    />
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => removeItem(item.id)}
                    disabled={form.items.length <= 1}
                    aria-label="Remove service"
                  >
                    <X size={15} />
                  </Button>
                </div>
              ))}
            </div>
          </div>

          {/* Tax + extra + totals */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              label="Tax (%)"
              type="number"
              min="0"
              step="any"
              value={form.taxPercent}
              onChange={(event) => setForm({ ...form, taxPercent: event.target.value })}
              placeholder="0"
            />
            <Input
              label="Extra charges (₹)"
              type="number"
              min="0"
              step="any"
              value={form.extraCharges}
              onChange={(event) => setForm({ ...form, extraCharges: event.target.value })}
              placeholder="0"
            />
            <div className="rounded-lg bg-slate-100 p-3 ring-1 ring-slate-200/60">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatCurrency(totals.subtotal)}</span>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Tax ({totals.taxPercent}%)</span>
                <span className="tabular-nums">{formatCurrency(totals.taxAmount)}</span>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Extra</span>
                <span className="tabular-nums">{formatCurrency(totals.extraCharges)}</span>
              </div>
              <div className="mt-1 flex items-center justify-between border-t border-slate-200 pt-1 text-sm font-semibold text-slate-900">
                <span>Total</span>
                <span className="tabular-nums">{formatCurrency(totals.total)}</span>
              </div>
            </div>
          </div>

          {/* Payment mode */}
          <div className="space-y-3">
            <Select
              label="Payment mode"
              value={form.paymentMode}
              onChange={(event) => setForm({ ...form, paymentMode: event.target.value })}
              options={[
                { value: "upi", label: "UPI" },
                { value: "bank", label: "Bank Transfer" },
              ]}
            />

            {form.paymentMode === "upi" ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="UPI ID"
                  value={form.upiId}
                  onChange={(event) => setForm({ ...form, upiId: event.target.value })}
                  placeholder="e.g. thesocialdev@upi"
                />
                <div className="space-y-1">
                  <p className="text-xs font-medium text-slate-500">UPI QR (optional)</p>
                  {qrGuidance ? (
                    <p className="text-[11px] text-slate-500">{qrGuidance}</p>
                  ) : null}
                  <div className="flex items-center justify-between">
                    <Button type="button" size="sm" variant="ghost" onClick={handleAddAmountQr}>
                      <Plus size={13} /> Add Amount QR
                    </Button>
                  </div>
                  {form.upiQr ? (
                    <div className="flex flex-col items-center gap-2">
                      <div className="flex items-center gap-3">
                        <img src={form.upiQr} alt="UPI QR" className="h-20 w-20 rounded-lg bg-white ring-1 ring-slate-200" />
                        <Button type="button" size="sm" variant="ghost" onClick={() => setForm({ ...form, upiQr: "", qrAmount: "" })}>
                          <X size={13} /> Remove
                        </Button>
                      </div>
                      {form.qrAmount ? <p className="text-[11px] text-slate-500">Amount QR · {form.qrAmount}</p> : null}
                    </div>
                  ) : (
                    <label className="flex h-20 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-100 text-xs text-slate-500 hover:bg-slate-200">
                      <Upload size={15} /> Upload QR image
                      <input type="file" accept="image/*" className="hidden" onChange={handleQrChange} />
                    </label>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Account name"
                  value={form.bank.accountName}
                  onChange={(event) => setForm({ ...form, bank: { ...form.bank, accountName: event.target.value } })}
                  placeholder="Account holder"
                />
                <Input
                  label="Account number"
                  value={form.bank.accountNumber}
                  onChange={(event) => setForm({ ...form, bank: { ...form.bank, accountNumber: event.target.value } })}
                  placeholder="Account number"
                />
                <Input
                  label="IFSC"
                  value={form.bank.ifsc}
                  onChange={(event) => setForm({ ...form, bank: { ...form.bank, ifsc: event.target.value } })}
                  placeholder="e.g. HDFC0001234"
                />
                <Input
                  label="Bank name"
                  value={form.bank.bankName}
                  onChange={(event) => setForm({ ...form, bank: { ...form.bank, bankName: event.target.value } })}
                  placeholder="Bank"
                />
              </div>
            )}
          </div>

          <Textarea
            label="Notes (optional)"
            rows={2}
            value={form.notes}
            onChange={(event) => setForm({ ...form, notes: event.target.value })}
            placeholder="Any terms or a thank-you note"
          />

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : editingId ? "Update bill" : "Create bill"}
            </Button>
          </div>
        </form>
      </Modal>

      <AmountQrDialog
        open={qrDialogOpen}
        onClose={() => setQrDialogOpen(false)}
        initialAmount={form.qrAmount}
        onGenerate={({ dataUrl, amount }) => {
          setQrDialogOpen(false);
          setForm((current) => ({ ...current, upiQr: dataUrl, qrAmount: amount }));
          setQrGuidance(null);
        }}
      />
    </>
  );
}