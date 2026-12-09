import { useEffect, useState } from "react";
import {
  Card,
  CardBody,
  Button,
  Input,
  Select,
  Modal,
  ConfirmDialog,
  Badge,
  useToast,
} from "@/components/ui";
import {
  listUsers,
  createUser,
  updateUser,
  resetUserPassword,
  deleteUser,
} from "@/services";
import { MODULES, PERMISSION_LEVELS } from "@/lib/permissions";
import {
  Users,
  UserPlus,
  Pencil,
  Trash2,
  KeyRound,
  Power,
  ShieldCheck,
} from "lucide-react";

function broadcastPermissionChange(userId) {
  // BroadcastChannel for same-browser tabs
  if (typeof BroadcastChannel !== "undefined") {
    const permChannel = new BroadcastChannel("tsd_crm_permissions");
    try {
      permChannel.postMessage({ type: "PERMISSIONS_UPDATED", userId });
    } catch {
      // Fall through to localStorage fallback
    } finally {
      permChannel.close();
    }
  }
  // localStorage fallback for browsers without BroadcastChannel
  try {
    localStorage.setItem("tsd_crm_permissions_updated", JSON.stringify({ userId, ts: Date.now() }));
  } catch {
    // ignore storage failures
  }
}

const LEVEL_LABEL = Object.fromEntries(
  PERMISSION_LEVELS.map((level) => [level.value, level.label])
);

function emptyPermissions() {
  return Object.fromEntries(MODULES.map((module) => [module.key, ""]));
}

function PermissionGrid({ value, onChange }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {MODULES.map((module) => (
        <Select
          key={module.key}
          label={module.label}
          value={value[module.key] ?? ""}
          onChange={(event) =>
            onChange({ ...value, [module.key]: event.target.value })
          }
          options={[
            { value: "", label: "No Access" },
            ...PERMISSION_LEVELS.map((level) => ({
              value: level.value,
              label: level.label,
            })),
          ]}
          className="w-full"
        />
      ))}
    </div>
  );
}

function grantedModules(permissions = {}) {
  return MODULES.filter((module) => permissions[module.key]).map((module) => ({
    label: module.label,
    level: permissions[module.key],
  }));
}

export default function TeamManagement() {
  const toast = useToast();

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const [addOpen, setAddOpen] = useState(false);
  const [addForm, setAddForm] = useState({
    name: "",
    email: "",
    password: "",
    tags: "",
    permissions: emptyPermissions(),
  });
  const [addErrors, setAddErrors] = useState({});
  const [adding, setAdding] = useState(false);

  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({
    name: "",
    isActive: true,
    tags: "",
    permissions: emptyPermissions(),
  });
  const [savingEdit, setSavingEdit] = useState(false);

  const [resetTarget, setResetTarget] = useState(null);
  const [resetPassword, setResetPassword] = useState("");
  const [resetting, setResetting] = useState(false);

  const [removeTarget, setRemoveTarget] = useState(null);
  const [removing, setRemoving] = useState(false);

  function load() {
    setLoading(true);
    setLoadError(null);
    listUsers()
      .then((data) => setUsers(Array.isArray(data) ? data : []))
      .catch((error) => setLoadError(error?.message ?? "Failed to load team members"))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
  }, []);

  function openAdd() {
    setAddForm({ name: "", email: "", password: "", tags: "", permissions: emptyPermissions() });
    setAddErrors({});
    setAddOpen(true);
  }

  async function handleCreate(event) {
    event.preventDefault();
    const nextErrors = {};
    if (!addForm.email.trim()) nextErrors.email = "Email is required.";
    const strongPasswordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]).{8,}$/;
    if (!strongPasswordRegex.test(addForm.password)) {
      nextErrors.password = "Password needs 8+ chars, uppercase, lowercase, number, and special character.";
    }
    if (Object.keys(nextErrors).length > 0) {
      setAddErrors(nextErrors);
      return;
    }
    setAdding(true);
    try {
      await createUser({
        name: addForm.name,
        email: addForm.email,
        password: addForm.password,
        tags: addForm.tags,
        permissions: Object.fromEntries(
          Object.entries(addForm.permissions).filter(([, level]) => level !== "")
        ),
      });
      toast.success("Team member created");
      setAddOpen(false);
      load();
    } catch (error) {
      setAddErrors({ submit: error?.message ?? "Failed to create user" });
    } finally {
      setAdding(false);
    }
  }

  function openEdit(user) {
    setEditTarget(user);
    setEditForm({
      name: user.name ?? "",
      isActive: user.isActive,
      tags: user.tags ?? "",
      permissions: { ...emptyPermissions(), ...(user.permissions ?? {}) },
    });
  }

  async function handleSaveEdit(event) {
    event.preventDefault();
    if (!editTarget) return;
    setSavingEdit(true);
    try {
      await updateUser(editTarget.id, {
        name: editForm.name,
        isActive: editForm.isActive,
        tags: editForm.tags,
        permissions: Object.fromEntries(
          Object.entries(editForm.permissions).filter(([, level]) => level !== "")
        ),
      });
      toast.success("Permissions updated");
      broadcastPermissionChange(editTarget.id);
      setEditTarget(null);
      load();
    } catch (error) {
      toast.error(error?.message ?? "Failed to update user");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleToggleActive(user) {
    try {
      await updateUser(user.id, { isActive: !user.isActive });
      toast.success(user.isActive ? "Account deactivated" : "Account activated");
      load();
    } catch (error) {
      toast.error(error?.message ?? "Failed to change account status");
    }
  }

  async function handleResetPassword(event) {
    event.preventDefault();
    if (!resetTarget) return;
    if (!resetPassword || resetPassword.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }
    setResetting(true);
    try {
      await resetUserPassword(resetTarget.id, resetPassword);
      toast.success("Password reset");
      setResetTarget(null);
      setResetPassword("");
    } catch (error) {
      toast.error(error?.message ?? "Failed to reset password");
    } finally {
      setResetting(false);
    }
  }

  async function handleRemove() {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      await deleteUser(removeTarget.id);
      toast.success("Team member removed");
      setRemoveTarget(null);
      load();
    } catch (error) {
      toast.error(error?.message ?? "Failed to remove user");
    } finally {
      setRemoving(false);
    }
  }

  return (
    <>
      <Card>
        <CardBody>
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div className="flex flex-wrap items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600">
                <Users size={16} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-slate-900">Team &amp; User Management</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Create employee accounts and assign per-module permissions. Only the owner can manage the team.
                </p>
              </div>
            </div>
            <Button size="sm" onClick={openAdd}>
              <UserPlus size={14} /> Add User
            </Button>
          </div>

          <div className="p-5">
            {loading ? (
              <div className="animate-pulse space-y-3">
                <div className="h-12 rounded bg-slate-100" />
                <div className="h-12 rounded bg-slate-100" />
              </div>
            ) : loadError ? (
              <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-500 ring-1 ring-inset ring-slate-200/60">
                {loadError}
              </div>
            ) : users.length === 0 ? (
              <div className="grid place-items-center gap-2 py-8 text-center">
                <ShieldCheck size={26} className="text-slate-300" aria-hidden="true" />
                <p className="text-sm font-medium text-slate-600">No team members yet</p>
                <p className="text-xs text-slate-400">
                  Add your first employee to share this workspace with them.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {users.map((user) => {
                  const granted = grantedModules(user.permissions);
                  return (
                    <li key={user.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {user.name || user.email}
                          </p>
                          {user.isOwner ? (
                            <Badge color="emerald">Owner</Badge>
                          ) : (
                            <Badge color={user.isActive ? "slate" : "rose"}>
                              {user.isActive ? "Active" : "Inactive"}
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-slate-500">{user.email}</p>
                        {(user.tags ?? "").split(",").map((tag) => tag.trim()).filter(Boolean).map((tag, index) => (
                          <span
                            key={`tag-${index}`}
                            className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 ring-1 ring-inset ring-slate-500/20"
                          >
                            {tag}
                          </span>
                        ))}
                        {!user.isOwner && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {granted.length === 0 ? (
                              <span className="text-[11px] text-slate-400">No module access</span>
                            ) : (
                              granted.map((entry, index) => (
                                <span
                                  key={`${user.id}-${index}`}
                                  className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 ring-1 ring-inset ring-slate-500/20"
                                >
                                  {entry.label} · {LEVEL_LABEL[entry.level] ?? entry.level}
                                </span>
                              ))
                            )}
                          </div>
                        )}
                      </div>

                      {!user.isOwner && (
                        <div className="flex shrink-0 flex-wrap items-center gap-1">
                          <Button size="sm" variant="secondary" onClick={() => openEdit(user)}>
                            <Pencil size={13} /> Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setResetTarget(user);
                              setResetPassword("");
                            }}
                          >
                            <KeyRound size={13} /> Reset
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleToggleActive(user)}
                          >
                            <Power size={13} /> {user.isActive ? "Deactivate" : "Activate"}
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => setRemoveTarget(user)}
                          >
                            <Trash2 size={13} /> Remove
                          </Button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </CardBody>
      </Card>

      {/* Add User */}
      <Modal isOpen={addOpen} onClose={() => (adding ? null : setAddOpen(false))} title="Add User" size="lg">
        <form onSubmit={handleCreate} className="space-y-4" noValidate>
          {addErrors.submit ? (
            <div className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600 ring-1 ring-inset ring-slate-200/60">
              {addErrors.submit}
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Name (optional)"
              value={addForm.name}
              onChange={(event) => setAddForm({ ...addForm, name: event.target.value })}
              placeholder="Employee name"
            />
            <Input
              label="Email"
              type="email"
              required
              value={addForm.email}
              onChange={(event) => setAddForm({ ...addForm, email: event.target.value })}
              error={addErrors.email}
              placeholder="employee@example.com"
            />
          </div>

          <Input
            label="Initial Password"
            type="text"
            required
            value={addForm.password}
            onChange={(event) => setAddForm({ ...addForm, password: event.target.value })}
            error={addErrors.password}
            hint="8+ chars, uppercase, lowercase, number, and special character."
          />

          <Input
            label="Tags (optional)"
            value={addForm.tags}
            onChange={(event) => setAddForm({ ...addForm, tags: event.target.value })}
            hint="Comma-separated labels (e.g. Senior, Sales, Support). Shown as badges on the team list."
          />

          <div>
            <p className="mb-2 text-xs font-medium text-slate-600">Module Permissions</p>
            <PermissionGrid
              value={addForm.permissions}
              onChange={(permissions) => setAddForm({ ...addForm, permissions })}
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="secondary" onClick={() => setAddOpen(false)} disabled={adding}>
              Cancel
            </Button>
            <Button type="submit" disabled={adding}>
              {adding ? "Creating…" : "Create account"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit permissions */}
      <Modal
        isOpen={Boolean(editTarget)}
        onClose={() => (savingEdit ? null : setEditTarget(null))}
        title="Edit Permissions"
        size="lg"
      >
        {editTarget ? (
          <form onSubmit={handleSaveEdit} className="space-y-4" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Name"
                value={editForm.name}
                onChange={(event) => setEditForm({ ...editForm, name: event.target.value })}
              />
              <label className="flex items-end gap-2 pb-1">
                <input
                  type="checkbox"
                  checked={editForm.isActive}
                  onChange={(event) => setEditForm({ ...editForm, isActive: event.target.checked })}
                  className="h-4 w-4 rounded bg-slate-100 border-slate-300 text-slate-900 focus:ring-slate-400"
                />
                <span className="text-xs font-medium text-slate-600">Account active</span>
              </label>
            </div>

            <Input
              label="Tags (optional)"
              value={editForm.tags}
              onChange={(event) => setEditForm({ ...editForm, tags: event.target.value })}
              hint="Comma-separated labels (e.g. Senior, Sales, Support). Shown as badges on the team list."
            />

            <div>
              <p className="mb-2 text-xs font-medium text-slate-600">Module Permissions</p>
              <PermissionGrid
                value={editForm.permissions}
                onChange={(permissions) => setEditForm({ ...editForm, permissions })}
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <Button type="button" variant="secondary" onClick={() => setEditTarget(null)} disabled={savingEdit}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingEdit}>
                {savingEdit ? "Saving…" : "Save changes"}
              </Button>
            </div>
          </form>
        ) : null}
      </Modal>

      {/* Reset password */}
      <Modal
        isOpen={Boolean(resetTarget)}
        onClose={() => (resetting ? null : setResetTarget(null))}
        title="Reset Password"
        size="sm"
      >
        {resetTarget ? (
          <form onSubmit={handleResetPassword} className="space-y-4" noValidate>
            <p className="text-xs text-slate-500">
              Set a new password for <span className="font-medium text-slate-700">{resetTarget.email}</span>.
            </p>
            <Input
              label="New Password"
              type="text"
              required
              value={resetPassword}
              onChange={(event) => setResetPassword(event.target.value)}
            hint="8+ chars, uppercase, lowercase, number, and special character."
            />
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <Button type="button" variant="secondary" onClick={() => setResetTarget(null)} disabled={resetting}>
                Cancel
              </Button>
              <Button type="submit" disabled={resetting}>
                {resetting ? "Resetting…" : "Reset password"}
              </Button>
            </div>
          </form>
        ) : null}
      </Modal>

      {/* Remove confirmation */}
      <ConfirmDialog
        open={Boolean(removeTarget)}
        onClose={() => (removing ? null : setRemoveTarget(null))}
        onConfirm={handleRemove}
        title="Remove Team Member?"
        message={
          removeTarget
            ? `This will permanently remove ${removeTarget.email} from the workspace. This action cannot be undone.`
            : ""
        }
        confirmLabel={removing ? "Removing…" : "Remove"}
        danger
      />
    </>
  );
}