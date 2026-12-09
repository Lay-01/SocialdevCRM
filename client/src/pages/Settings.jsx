import { useEffect, useState } from "react";
import {
  PageHeader,
  Card,
  CardBody,
  Button,
  Input,
  FormField,
  ConfirmDialog,
  useToast,
  Select,
  Badge,
} from "@/components/ui";
import { resetAllData, changePassword } from "@/services";
import {
  getProviderConfig,
  saveProviderConfig,
  clearProviderKey,
  testConnection,
  fetchModels,
  selectModel,
  PROVIDER_OPTIONS,
} from "@/services/writingAssistant";
import { usePageTitle } from "@/lib/hooks";
import { Eye, EyeOff, Lock, CheckCircle2, Key, RefreshCw, Mail, UserCircle } from "lucide-react";
import {
  useBusinessIdentity,
  updateBusinessIdentity,
  resetBusinessIdentity,
  DEFAULTS,
} from "@/lib/businessIdentity";
import { isDemoMode } from "@/services/api";
import { isOwner } from "@/lib/permissions";
import { useIdentity } from "@/lib/identity";
import BusinessLogoUpload from "@/components/settings/BusinessLogoUpload";
import TeamManagement from "@/components/settings/TeamManagement";

function PanelHeader({ icon: Icon, title, description, actions }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
      <div className="flex flex-wrap items-start gap-3">
        {Icon ? (
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600">
            <Icon size={16} aria-hidden="true" />
          </span>
        ) : null}
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
          {description ? (
            <p className="mt-0.5 text-xs text-slate-500">{description}</p>
          ) : null}
        </div>
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </div>
  );
}

function SectionLabel({ children }) {
  return (
    <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 lg:col-span-3">
      {children}
    </h2>
  );
}

export default function Settings() {
  usePageTitle("Settings");
  const toast = useToast();

  const identity = useBusinessIdentity();
  const user = useIdentity();
  const ownerEmail = user?.email || "";
  const owner = isOwner(user) && !isDemoMode();

  const [form, setForm] = useState(identity);
  const [saved, setSaved] = useState(false);
  const [showResetDataModal, setShowResetDataModal] = useState(false);
  const [resettingData, setResettingData] = useState(false);

  // Change Password State
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [pwdError, setPwdError] = useState(null);
  const [pwdSuccess, setPwdSuccess] = useState(false);
  const [changingPwd, setChangingPwd] = useState(false);

  // AI Provider Configuration State
  const [aiConfig, setAiConfig] = useState(null);
  const [aiLoading, setAiLoading] = useState(true);
  const [aiError, setAiError] = useState(null);
  const [apiKey, setApiKey] = useState("");
  const [providerId, setProviderId] = useState("openrouter");
  const [customBaseUrl, setCustomBaseUrl] = useState("");
  const [customModel, setCustomModel] = useState("");
  const [keyVisible, setKeyVisible] = useState(false);
  const [testingKey, setTestingKey] = useState(false);
  const [models, setModels] = useState([]);
  const [modelsLoading, setModelsLoading] = useState([]);

  async function handleConfirmResetData() {
    setResettingData(true);
    try {
      await resetAllData();
      toast.success("CRM reset complete! All pipeline numbers set to 0.");
    } catch (cause) {
      toast.error(cause.message ?? "Could not reset CRM data.");
    } finally {
      setResettingData(false);
    }
  }

  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(false), 2000);
    return () => clearTimeout(timer);
  }, [saved]);

  useEffect(() => {
    loadAiConfig();
  }, []);

  async function loadAiConfig() {
    setAiLoading(true);
    setAiError(null);
    try {
      const data = await getProviderConfig();
      setAiConfig(data);
      if (data.provider) setProviderId(data.provider);
      if (data.customBaseUrl) setCustomBaseUrl(data.customBaseUrl);
      if (data.availableModels && data.availableModels.length > 0) {
        setModels(data.availableModels);
      }
    } catch (error) {
      setAiError(error.message || "Failed to load AI configuration.");
    } finally {
      setAiLoading(false);
    }
  }

  async function handleSaveAiConfig() {
    if (!providerId) {
      toast.error("Please select an AI provider.");
      return;
    }
    if (!apiKey.trim()) {
      toast.error("Please enter an API key.");
      return;
    }
    setTestingKey(true);
    try {
      const result = await testConnection(providerId, apiKey, customBaseUrl || undefined);
      if (result.valid) {
        await saveProviderConfig({
          provider: providerId,
          apiKey,
          customBaseUrl: providerId === "other" ? customBaseUrl : undefined,
        });
        setModels(result.models || []);
        const detectedCount = result.models?.length ?? 0;
        toast.success(`${result.providerLabel || providerId} API key validated — ${detectedCount} model(s) detected.`);
        setApiKey("");
      } else {
        toast.error(result.error || "Invalid API key.");
      }
    } catch (error) {
      toast.error(error.message || "Connection test failed.");
    } finally {
      setTestingKey(false);
      loadAiConfig();
    }
  }

  async function handleSaveKey() {
    if (!providerId) {
      toast.error("Please select an AI provider.");
      return;
    }
    if (!apiKey.trim()) {
      toast.error("Please enter an API key.");
      return;
    }
    if (providerId === "other" && !customBaseUrl.trim()) {
      toast.error("Please enter a custom base URL.");
      return;
    }
    setTestingKey(true);
    try {
      await saveProviderConfig({
        provider: providerId,
        apiKey,
        customBaseUrl: providerId === "other" ? customBaseUrl : undefined,
      });
      toast.success("API key saved.");
      setApiKey("");
      loadAiConfig();
    } catch (error) {
      toast.error(error.message || "Failed to save API key.");
    } finally {
      setTestingKey(false);
    }
  }

  async function handleDeleteKey() {
    setTestingKey(true);
    try {
      await clearProviderKey();
      setModels([]);
      setApiKey("");
      toast.success("API key deleted.");
      loadAiConfig();
    } catch (error) {
      toast.error(error.message || "Failed to delete API key.");
    } finally {
      setTestingKey(false);
    }
  }

  async function handleRefreshModels() {
    setModelsLoading(true);
    setAiError(null);
    try {
      const result = await fetchModels();
      setModels(result.models || []);
      toast.success(`Models refreshed (${result.freeCount} free, ${result.paidCount} paid).`);
    } catch (error) {
      setAiError(error.message || "Failed to refresh models.");
      toast.error("Failed to refresh models.");
    } finally {
      setModelsLoading(false);
    }
  }

  async function handleSelectModel(purpose, modelId) {
    try {
      await selectModel(purpose, modelId);
      toast.success(`Model selected for ${purpose}.`);
      loadAiConfig();
    } catch (error) {
      toast.error(error.message || "Failed to select model.");
    }
  }

  function update(key) {
    return (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
  }

  function handleSave(event) {
    event.preventDefault();
    updateBusinessIdentity(form);
    setSaved(true);
    toast.success("Settings saved");
  }

  function handleReset() {
    resetBusinessIdentity();
    setForm({ ...DEFAULTS });
    toast.info("Settings reset to defaults");
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setPwdError(null);
    setPwdSuccess(false);

    if (!currentPassword) {
      setPwdError("Please enter your current password.");
      return;
    }
    if (!newPassword || newPassword.length < 8) {
      setPwdError("New password must be at least 8 characters long.");
      return;
    }
    if (!/[A-Z]/.test(newPassword) || !/[a-z]/.test(newPassword) || !/[0-9]/.test(newPassword) || !/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(newPassword)) {
      setPwdError("Password must include uppercase, lowercase, number, and special character.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdError("New password and confirm password do not match.");
      return;
    }

    setChangingPwd(true);
    try {
      await changePassword(currentPassword, newPassword);
      setPwdSuccess(true);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password changed successfully!");
    } catch (err) {
      setPwdError(err.message || "Failed to change password. Please verify your current password.");
    } finally {
      setChangingPwd(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Settings &amp; Security"
        description="Workspace branding, account preferences, password management, and AI provider configuration."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <SectionLabel>Workspace</SectionLabel>
        {/* Business Profile */}
        <Card className="lg:col-span-3">
          <CardBody>
            <PanelHeader
              icon={UserCircle}
              title="Business Profile"
              description="Workspace name and branding used across the CRM."
            />
            <div className="p-5">
              <form onSubmit={handleSave} noValidate>
                <BusinessLogoUpload value={form.businessLogo} onChange={(logo) => setForm({ ...form, businessLogo: logo })} />

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Workspace name"
                    required
                    value={form.businessName}
                    onChange={update("businessName")}
                    placeholder="e.g. The Social Dev"
                  />
                  <div className="flex items-end gap-2">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">Owner email</span>
                    <div className="flex h-10 items-center gap-2 rounded-lg bg-slate-50 px-3 text-sm text-slate-700 ring-1 ring-inset ring-slate-200">
                      <Mail size={14} className="text-slate-400 shrink-0" aria-hidden="true" />
                      <span className="truncate text-slate-900">{ownerEmail || "Not available"}</span>
                    </div>
                  </div>
                  <p className="col-span-full mt-1 text-[11px] text-slate-400">
                    Owner email is read-only and taken from your signed-in account.
                  </p>
                  <Input
                    label="Contact phone"
                    type="tel"
                    value={form.phone}
                    onChange={update("phone")}
                    placeholder="+91 ..."
                  />

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">Currency</span>
                    <select
                      value={form.currency}
                      onChange={update("currency")}
                      className="h-10 w-full rounded-lg bg-elevated px-3 text-sm text-slate-900 ring-1 ring-inset ring-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-600"
                    >
                      <option value="INR">INR ₹</option>
                      <option value="USD">USD $</option>
                      <option value="EUR">EUR €</option>
                    </select>
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">Week starts on</span>
                    <select
                      value={form.weekStart}
                      onChange={update("weekStart")}
                      className="h-10 w-full rounded-lg bg-elevated px-3 text-sm text-slate-900 ring-1 ring-inset ring-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-600"
                    >
                      <option value="monday">Monday</option>
                      <option value="sunday">Sunday</option>
                    </select>
                  </label>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-2">
                  <Button type="submit">Save profile</Button>
                  <Button type="button" variant="ghost" onClick={handleReset}>
                    Reset
                  </Button>
                  {saved && (
                    <span role="status" className="text-xs font-medium text-emerald-600">
                      Saved ✓
                    </span>
                  )}
                </div>
              </form>
            </div>
          </CardBody>
        </Card>

        <SectionLabel>AI &amp; Integrations</SectionLabel>
        {/* AI Provider Configuration */}
        <Card className="lg:col-span-3">
          <CardBody>
            <PanelHeader
              icon={Key}
              title="AI Provider Configuration"
              description="Configure the AI provider for AI-powered email and WhatsApp writing. Your API key is stored server-side only."
            />
            <div className="p-5">
              {aiLoading ? (
                <div className="mt-4 animate-pulse space-y-3">
                  <div className="h-10 rounded bg-slate-100" />
                  <div className="h-10 rounded bg-slate-100" />
                </div>
              ) : (
                <form onSubmit={(e) => e.preventDefault()} className="mt-4 space-y-4">
                  {aiError ? (
                    <div className="rounded-lg bg-rose-500/10 p-2.5 text-xs text-rose-300">{aiError}</div>
                  ) : null}

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-slate-600">AI Provider</span>
                    <Select
                      hideLabel
                      value={providerId}
                      onChange={(event) => setProviderId(event.target.value)}
                      options={PROVIDER_OPTIONS.map((p) => ({ value: p.value, label: p.label }))}
                      placeholder="Select provider…"
                    />
                  </label>

                  {providerId === "other" && (
                    <div className="space-y-3">
                      <Input
                        label="Custom Base URL"
                        value={customBaseUrl}
                        onChange={(event) => setCustomBaseUrl(event.target.value)}
                        placeholder="https://api.example.com/v1"
                        hint="Endpoint for your custom AI provider (OpenAI-compatible)."
                      />
                      <Input
                        label="Custom Model ID"
                        value={customModel}
                        onChange={(event) => setCustomModel(event.target.value)}
                        placeholder="e.g. my-custom-model"
                        hint="Model identifier to use for generation."
                      />
                    </div>
                  )}

                  <Input
                    label={`${aiConfig?.providerLabel || providerId.toUpperCase()} API Key`}
                    type={keyVisible ? "text" : "password"}
                    value={apiKey}
                    onChange={(event) => setApiKey(event.target.value)}
                    placeholder="sk-or-…"
                    hint="Stored server-side only. Used to call the selected provider directly."
                  />
                  <div className="flex items-center gap-2 mt-1">
                    <input
                      id="toggle-ai-key"
                      type="checkbox"
                      checked={keyVisible}
                      onChange={() => setKeyVisible((v) => !v)}
                      className="h-4 w-4 rounded bg-slate-100 border-slate-300 text-slate-900 focus:ring-slate-400"
                    />
                    <label htmlFor="toggle-ai-key" className="text-[10px] text-slate-500 cursor-pointer">
                      Show key
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <Button
                      type="button"
                      onClick={handleSaveAiConfig}
                      disabled={
                        testingKey ||
                        !apiKey.trim() ||
                        (providerId === "other" && !customBaseUrl.trim())
                      }
                    >
                      {testingKey && (
                        <RefreshCw size={13} className="animate-spin" />
                      )}
                      {!testingKey && <RefreshCw size={13} />}
                      {!testingKey && "Test Connection"}
                    </Button>
                    <Button
                      type="button"
                      onClick={handleSaveKey}
                      disabled={
                        testingKey ||
                        !apiKey.trim() ||
                        (providerId === "other" && !customBaseUrl.trim())
                      }
                    >
                      Save Key
                    </Button>
                    {aiConfig?.hasKey && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={handleDeleteKey}
                        disabled={testingKey}
                      >
                        Delete Key
                      </Button>
                    )}
                  </div>

                  {aiConfig?.connectionStatus === "connected" && (
                    <div className="pt-3 border-t border-slate-200">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                            Detected Models
                          </span>
                          {models.length > 0 ? (
                            <span className="text-[10px] text-emerald-600 font-medium">
                              {models.length} model(s) available
                            </span>
                          ) : (
                            <span className="text-[10px] text-rose-600 font-medium">No models found</span>
                          )}
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={handleRefreshModels}
                          disabled={modelsLoading}
                        >
                          {modelsLoading && (
                            <RefreshCw size={13} className="animate-spin" />
                          )}
                          {!modelsLoading && <RefreshCw size={13} />}
                          {!modelsLoading && "Refresh"}
                        </Button>
                      </div>

                      {models.length > 0 ? (
                        <div className="space-y-1 max-h-44 overflow-y-auto pr-1">
                          {models.map((m) => (
                            <div
                              key={m.id}
                              className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-slate-50/50 text-xs border border-slate-100/50"
                            >
                              <div className="flex items-center gap-2">
                                <span className="font-medium text-slate-900 truncate max-w-xs">{m.name}</span>
                                <span className="text-[9px] text-slate-500">{m.provider}</span>
                                <Badge
                                  color={m.isFree ? "emerald" : "slate"}
                                  className="text-[9px] leading-none"
                                >
                                  {m.isFree ? "Free" : "Paid"}
                                </Badge>
                              </div>
                              <span className="text-slate-400">
                                {m.contextLength ? `${m.contextLength}k ctx` : "—"}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="pt-2">
                          <p className="text-[10px] text-rose-600">
                            No models detected. Check your API key and try refreshing.
                          </p>
                        </div>
                      )}

                      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="text-[10px] text-slate-500 block mb-1">Email Writing Model</label>
                          <Select
                            hideLabel
                            value={aiConfig.models.email || ""}
                            onChange={(event) => handleSelectModel("email", event.target.value)}
                            options={models.map((m) => ({
                              value: m.id,
                              label: `${m.name} ${m.isFree ? "(free)" : "(paid)"}`,
                            }))}
                            placeholder="Select model…"
                            className="text-xs"
                            disabled={models.length === 0}
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-slate-500 block mb-1">WhatsApp Writing Model</label>
                          <Select
                            hideLabel
                            value={aiConfig.models.whatsapp || ""}
                            onChange={(event) => handleSelectModel("whatsapp", event.target.value)}
                            options={models.map((m) => ({
                              value: m.id,
                              label: `${m.name} ${m.isFree ? "(free)" : "(paid)"}`,
                            }))}
                            placeholder="Select model…"
                            className="text-xs"
                            disabled={models.length === 0}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {!aiConfig?.hasKey && (
                    <div className="pt-3 text-[10px] text-slate-400">
                      Configure your OpenRouter API key above to enable AI writing in the CRM.
                    </div>
                  )}
                </form>
              )}
            </div>
          </CardBody>
        </Card>

{!isDemoMode() && (
  <>
    <SectionLabel>Security &amp; Access</SectionLabel>
    {/* Change Password */}
    <Card className="lg:col-span-3">
      <CardBody>
        <PanelHeader icon={Lock} title="Change Password" description="Update your account password from inside the CRM." />
        <div className="p-5">
          <form onSubmit={handleChangePassword} className="mt-4 max-w-md space-y-3">
            {pwdError ? (
              <div className="rounded-lg bg-rose-500/10 p-2.5 text-xs text-rose-300">{pwdError}</div>
            ) : null}

            {pwdSuccess ? (
              <div className="flex items-center gap-1.5 rounded-lg bg-emerald-500/10 p-2.5 text-xs font-medium text-emerald-300">
                <CheckCircle2 size={14} /> Password updated successfully!
              </div>
            ) : null}

            <FormField label="Current Password" required>
              <div className="relative">
                <Input
                  type={showPasswords ? "text" : "password"}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                  className="pr-9"
                />
                <button
                  type="button"
                  onClick={() => setShowPasswords(!showPasswords)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPasswords ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </FormField>

            <FormField label="New Password" required>
              <Input
                type={showPasswords ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 8 chars (A-z, 0-9, @#$)"
              />
            </FormField>

            <FormField label="Confirm New Password" required>
              <Input
                type={showPasswords ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
              />
            </FormField>

            <div className="pt-2">
              <Button type="submit" size="sm" disabled={changingPwd}>
                {changingPwd ? "Updating…" : "Update Password"}
              </Button>
            </div>
          </form>
        </div>
      </CardBody>
    </Card>
  </>
)}

        {/* Danger Zone */}
        <Card className="border-rose-500/30 bg-rose-500/5 lg:col-span-3">
          <CardBody>
            <PanelHeader title="Danger Zone — Reset Workspace" description="Reset all CRM data to 0. This will clear all leads, clients, projects, follow-ups, revenue, expenses, and pending balances." />
            <div className="p-5">
              <div className="mt-4">
                <Button type="button" variant="danger" size="sm" onClick={() => setShowResetDataModal(true)}>
                  Reset All Data to 0
                </Button>
              </div>
            </div>
          </CardBody>
        </Card>
      </div>

      {/* Team & User Management (owner only, live mode) */}
      {owner && (
        <div className="mt-6">
          <TeamManagement />
        </div>
      )}

      <ConfirmDialog
        open={showResetDataModal}
        onClose={() => setShowResetDataModal(false)}
        onConfirm={handleConfirmResetData}
        title="Reset All CRM Data to 0?"
        message="Are you sure you want to reset all CRM data? This will set all pipeline numbers, total revenue, pending payments, expenses, and profit metrics to 0 and clear all leads, clients, and follow-ups. This action requires your explicit confirmation."
        confirmLabel={resettingData ? "Resetting…" : "Yes, Reset Everything to 0"}
        danger
      />
    </>
  );
}