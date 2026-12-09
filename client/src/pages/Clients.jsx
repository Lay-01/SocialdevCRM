import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  PageHeader,
  Card,
  CardHeader,
  Badge,
  Button,
  Input,
  Select,
  EmptyState,
} from "@/components/ui";
import { listClients } from "@/services";
import { formatCurrency } from "@/lib/utils";
import { usePageTitle } from "@/lib/hooks";
import ClientProfileModal from "@/components/crm/ClientProfileModal";
import ReportMenu from "@/components/crm/ReportMenu";
import ResetDataButton from "@/components/crm/ResetDataButton";
import { Trophy, Building2, Search, RotateCcw, Eye, FolderKanban, Phone, Mail } from "lucide-react";

export default function Clients() {
  usePageTitle("Clients");

  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Search & Filter
  const [search, setSearch] = useState("");
  const [selectedClient, setSelectedClient] = useState(null);

  function loadClients() {
    setLoading(true);
    listClients()
      .then((data) => {
        setClients(data || []);
        setError(null);
      })
      .catch((err) => setError(err))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadClients();
  }, []);

  function resetFilters() {
    setSearch("");
  }

  const filteredClients = clients.filter((c) => {
    if (!search.trim()) return true;
    const term = search.toLowerCase();
    return (
      c.businessName?.toLowerCase().includes(term) ||
      c.contactPerson?.toLowerCase().includes(term) ||
      c.phone?.toLowerCase().includes(term) ||
      c.email?.toLowerCase().includes(term)
    );
  });

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {[0, 1].map((idx) => (
          <Card key={idx} className="p-5">
            <div className="animate-pulse space-y-3">
              <div className="h-5 w-48 rounded bg-slate-200" />
              <div className="h-16 w-full rounded bg-slate-100" />
            </div>
          </Card>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <Card className="p-8 text-center text-rose-600">
        <h2 className="text-sm font-semibold">Couldn't load clients</h2>
        <p className="mt-1 text-xs text-slate-500">{error.message}</p>
      </Card>
    );
  }

  return (
    <>
      <PageHeader
        title="Won Clients"
        description={`${clients.length} active client ${clients.length === 1 ? "entity" : "entities"} · multi-project financials`}
        actions={
          <div className="flex items-center gap-2">
            <ReportMenu sections={["clients", "pipeline", "complete"]} />
            <ResetDataButton onReset={() => window.location.reload()} />
          </div>
        }
      />

      {/* Filter Bar */}
      <Card className="mb-6 p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="relative min-w-[240px] flex-1 sm:max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by business, contact, phone, email..."
              className="pl-9 text-xs"
            />
          </div>

          <Button variant="secondary" size="sm" onClick={resetFilters}>
            <RotateCcw size={14} /> Reset Filters
          </Button>
        </div>
      </Card>

      {filteredClients.length === 0 ? (
        <Card>
          <EmptyState
            icon={Trophy}
            title="No clients found"
            description="When a lead transitions to Won or a project is approved, the client is represented here."
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filteredClients.map((client) => {
            const fin = client.financials || {};
            const projectsCount = (client.projects || []).length;

            return (
              <Card key={client.id} className="p-5 hover:border-slate-300">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Building2 size={16} className="text-slate-400" />
                      <h3 className="text-base font-semibold text-slate-900">{client.businessName}</h3>
                      <Badge color="blue">{projectsCount} {projectsCount === 1 ? "Project" : "Projects"}</Badge>
                    </div>

                    <p className="text-xs text-slate-500">
                      Contact: <span className="font-medium text-slate-700">{client.contactPerson}</span>
                      {client.phone ? ` · ${client.phone}` : ""}
                    </p>
                  </div>

                  <Button size="sm" variant="secondary" onClick={() => setSelectedClient(client)}>
                    <Eye size={14} /> Profile
                  </Button>
                </div>

                {/* Financial Summary Grid */}
                <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg border border-slate-100 bg-slate-50/70 p-3 text-xs sm:grid-cols-6">
                  <div>
                    <span className="text-slate-400">Total Value</span>
                    <p className="font-semibold text-slate-900">{formatCurrency(fin.totalProjectValue || 0)}</p>
                  </div>
                  <div>
                    <span className="text-slate-400">Total Paid</span>
                    <p className="font-semibold text-emerald-600">{formatCurrency(fin.totalAmountPaid || 0)}</p>
                  </div>
                  <div>
                    <span className="text-slate-400">Total Pending</span>
                    <p className="font-semibold text-amber-600">{formatCurrency(fin.totalPending || 0)}</p>
                  </div>
                  <div>
                    <span className="text-slate-400">Expenses</span>
                    <p className="font-semibold text-rose-600">{formatCurrency(fin.totalExpenses || 0)}</p>
                  </div>
                  <div>
                    <span className="text-slate-400">Expected Profit</span>
                    <p className="font-semibold text-indigo-600">{formatCurrency(fin.expectedProfit || 0)}</p>
                  </div>
                  <div>
                    <span className="text-slate-400">Realized Profit</span>
                    <p className="font-semibold text-brand-600">{formatCurrency(fin.realizedProfit || 0)}</p>
                  </div>
                </div>

                {client.lead ? (
                  <div className="mt-3 flex justify-end">
                    <Link to={`/leads/${client.lead.id}`} className="text-xs font-medium text-brand-600 hover:text-brand-700">
                      View original lead record →
                    </Link>
                  </div>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}

      {/* Client Profile Modal */}
      <ClientProfileModal
        isOpen={Boolean(selectedClient)}
        onClose={() => setSelectedClient(null)}
        client={selectedClient}
      />
    </>
  );
}
