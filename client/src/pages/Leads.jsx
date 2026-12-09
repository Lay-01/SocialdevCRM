import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  PageHeader,
  Button,
  Card,
  Input,
  Select,
  EmptyState,
  TableRowsSkeleton,
  Pagination,
} from "@/components/ui";
import LeadsTable from "@/components/crm/LeadsTable";
import ReportMenu from "@/components/crm/ReportMenu";
import ResetDataButton from "@/components/crm/ResetDataButton";
import { listLeads, deleteLead } from "@/services";
import { LEAD_STATUSES } from "@/lib/constants";
import { usePageTitle } from "@/lib/hooks";
import { useToast } from "@/components/ui";
import { Users, Plus, Search, RotateCcw } from "lucide-react";
import { usePermissions } from "@/lib/permissions";

const PAGE_SIZE = 8;

export default function Leads() {
  usePageTitle("Leads");
  const toast = useToast();
  const { can } = usePermissions();

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortDir, setSortDir] = useState("desc");
  const [page, setPage] = useState(1);

  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput), 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    listLeads({ search, status, page, pageSize: PAGE_SIZE, sortBy, sortDir })
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((cause) => {
        if (!cancelled) setError(cause);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [search, status, page, sortBy, sortDir]);

  useEffect(() => {
    setPage(1);
  }, [search, status, sortBy, sortDir]);

  function toggleSort(columnKey) {
    if (sortBy === columnKey) {
      setSortDir((current) => (current === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(columnKey);
      setSortDir("asc");
    }
  }

  function resetFilters() {
    setSearchInput("");
    setSearch("");
    setStatus("all");
    setSortBy("createdAt");
    setSortDir("desc");
    setPage(1);
  }

  async function handleDelete(lead) {
    const confirmed = window.confirm(
      `Delete lead "${lead.businessName}"? This cannot be undone.`
    );
    if (!confirmed) return;
    try {
      await deleteLead(lead.id);
      toast.success(`Lead "${lead.businessName}" deleted`);
      if (data.items.length === 1 && page > 1) {
        setPage((current) => current - 1);
      } else {
        setData((current) => ({
          ...current,
          items: current.items.filter((item) => item.id !== lead.id),
          total: Math.max(current.total - 1, 0),
        }));
      }
    } catch (cause) {
      toast.error(cause?.message ?? "Failed to delete lead");
    }
  }

  const showEmptyState = !loading && !error && data.items.length === 0;
  const isFiltered = Boolean(search) || status !== "all";

  return (
    <>
      <PageHeader
        title="Leads"
        description="Track every prospect through your agency pipeline."
        actions={
          <div className="flex items-center gap-2">
            <ReportMenu sections={["leads", "pipeline", "complete"]} />
            <ResetDataButton onReset={() => window.location.reload()} />
            {can("leads", "write") && (
              <Link to="/leads/new">
                <Button>
                  <Plus size={16} aria-hidden="true" />
                  Add Lead
                </Button>
              </Link>
            )}
          </div>
        }
      />

      <Card className="p-4 mb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <Input
                label="Search leads"
                hideLabel
                type="search"
                placeholder="Search by business, contact, email or location..."
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                className="pl-9 text-xs"
              />
            </div>

            <Select
              label="Filter by status"
              hideLabel
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              className="text-xs"
              options={[
                { value: "all", label: "All Statuses" },
                ...LEAD_STATUSES,
              ]}
            />
          </div>

          <Button variant="secondary" size="sm" onClick={resetFilters}>
            <RotateCcw size={14} /> Reset Filters
          </Button>
        </div>
      </Card>

      <Card>
        {error ? (
          <EmptyState
            icon={Users}
            title="Couldn't load leads"
            description={error.message ?? "Something went wrong. Please try again."}
          />
        ) : loading ? (
          <TableRowsSkeleton rows={6} />
        ) : showEmptyState ? (
          <EmptyState
            icon={Users}
            title={isFiltered ? "No matching leads" : "No leads yet"}
            description={
              isFiltered
                ? "Try a different search term or clear the status filter."
                : "Add your first lead to start building your pipeline."
            }
            action={
              !isFiltered && can("leads", "write") ? (
                <Link to="/leads/new">
                  <Button>
                    <Plus size={16} aria-hidden="true" />
                    Add Lead
                  </Button>
                </Link>
              ) : null
            }
          />
        ) : (
          <>
            <LeadsTable
              items={data.items}
              sortBy={sortBy}
              onSortToggle={toggleSort}
              onDelete={can("leads", "delete") ? handleDelete : undefined}
            />
            <Pagination
              page={page}
              pageSize={PAGE_SIZE}
              total={data.total}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>
    </>
  );
}
