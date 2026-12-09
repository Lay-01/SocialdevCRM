import { Link } from "react-router-dom";
import { Modal, Card, Badge, Button } from "@/components/ui";
import { formatCurrency } from "@/lib";
import { FolderKanban, Phone, Mail, Globe, MapPin, DollarSign, Eye } from "lucide-react";

export default function ClientProfileModal({ isOpen, onClose, client }) {
  if (!client) return null;

  const fin = client.financials || {};
  const projectsList = client.projects || [];

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Client Profile — ${client.businessName}`} size="xl">
      <div className="space-y-6 text-xs">
        {/* Contact Info Header */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <h3 className="text-sm font-semibold text-slate-900">{client.businessName}</h3>
          <p className="mt-0.5 text-slate-500">Contact Person: {client.contactPerson}</p>

          <div className="mt-3 flex flex-wrap items-center gap-4 text-slate-600">
            {client.phone ? (
              <span className="flex items-center gap-1">
                <Phone size={13} className="text-slate-400" /> {client.phone}
              </span>
            ) : null}
            {client.email ? (
              <span className="flex items-center gap-1">
                <Mail size={13} className="text-slate-400" /> {client.email}
              </span>
            ) : null}
            {client.website ? (
              <span className="flex items-center gap-1">
                <Globe size={13} className="text-slate-400" /> {client.website}
              </span>
            ) : null}
            {client.location ? (
              <span className="flex items-center gap-1">
                <MapPin size={13} className="text-slate-400" /> {client.location}
              </span>
            ) : null}
          </div>
        </div>

        {/* Financial Summary Grid */}
        <div>
          <h4 className="mb-2 font-semibold uppercase tracking-wider text-slate-500">Financial Summary</h4>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-lg border border-slate-100 bg-elevated p-3 shadow-xs">
              <span className="text-slate-400">Total Project Value</span>
              <p className="mt-1 text-sm font-bold text-slate-900">{formatCurrency(fin.totalProjectValue || 0)}</p>
            </div>
            <div className="rounded-lg border border-slate-100 bg-elevated p-3 shadow-xs">
              <span className="text-slate-400">Total Paid</span>
              <p className="mt-1 text-sm font-bold text-emerald-600">{formatCurrency(fin.totalAmountPaid || 0)}</p>
            </div>
            <div className="rounded-lg border border-slate-100 bg-elevated p-3 shadow-xs">
              <span className="text-slate-400">Total Pending</span>
              <p className="mt-1 text-sm font-bold text-amber-600">{formatCurrency(fin.totalPending || 0)}</p>
            </div>
            <div className="rounded-lg border border-slate-100 bg-elevated p-3 shadow-xs">
              <span className="text-slate-400">Total Expenses</span>
              <p className="mt-1 text-sm font-bold text-rose-600">{formatCurrency(fin.totalExpenses || 0)}</p>
            </div>
            <div className="rounded-lg border border-slate-100 bg-elevated p-3 shadow-xs">
              <span className="text-slate-400">Expected Profit</span>
              <p className="mt-1 text-sm font-bold text-indigo-600">{formatCurrency(fin.expectedProfit || 0)}</p>
            </div>
            <div className="rounded-lg border border-slate-100 bg-elevated p-3 shadow-xs">
              <span className="text-slate-400">Realized Profit</span>
              <p className="mt-1 text-sm font-bold text-brand-600">{formatCurrency(fin.realizedProfit || 0)}</p>
            </div>
          </div>
        </div>

        {/* Client Projects List */}
        <div>
          <h4 className="mb-2 font-semibold uppercase tracking-wider text-slate-500">Client Projects ({projectsList.length})</h4>
          {projectsList.length > 0 ? (
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-elevated">
              {projectsList.map((p) => (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 p-3.5 hover:bg-slate-50/50">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900">{p.projectName}</span>
                      <Badge color={p.approvalStatus === "approved" ? "emerald" : p.approvalStatus === "rejected" ? "rose" : "amber"}>
                        {p.approvalStatus.replace(/_/g, " ")}
                      </Badge>
                      <Badge color="blue">{p.projectStatus.replace(/_/g, " ")}</Badge>
                      <Badge color={p.paymentStatus === "fully_paid" ? "emerald" : p.paymentStatus === "partially_paid" ? "amber" : "slate"}>
                        {p.paymentStatus.replace(/_/g, " ")}
                      </Badge>
                    </div>

                    <p className="text-slate-500">
                      Value: <span className="font-medium text-slate-800">{formatCurrency(p.finalAgreedPrice)}</span>
                      {" · Paid: "}
                      <span className="font-medium text-emerald-600">{formatCurrency(p.financials?.totalPaid || 0)}</span>
                      {" · Pending: "}
                      <span className="font-medium text-amber-600">{formatCurrency(p.financials?.pendingAmount || 0)}</span>
                    </p>
                  </div>

                  <Link to={`/projects/${p.id}`} onClick={onClose}>
                    <Button size="sm" variant="secondary">
                      <Eye size={13} /> View Details
                    </Button>
                  </Link>
                </div>
              ))}
            </div>
          ) : (
            <p className="rounded-lg border border-slate-100 bg-slate-50 p-4 text-center text-slate-400">
              No projects created for this client yet.
            </p>
          )}
        </div>

        <div className="flex justify-end border-t border-slate-100 pt-3">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
}
