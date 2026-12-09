/* The preset action is intentionally named for its UI meaning, not a React hook. */
/* eslint-disable react-hooks/rules-of-hooks */
import { useEffect, useState } from "react";
import { Button, Card, Input, Select, Textarea, useToast } from "@/components/ui";
import { cn } from "@/lib/utils";
import { getProviderConfig, fetchModels, selectModel, generateEmail, generateWhatsApp, splitEmail, providerUrl } from "@/services/writingAssistant";
import { usePageTitle } from "@/lib/hooks";
import EmailEditor from "@/components/writing/EmailEditor";
import { Check, ChevronDown, Edit3, Globe2, Mail, MessageCircle, Plus, RefreshCw, Send, Sparkles, Smile, X } from "lucide-react";
import "./writingAssistant.css";

const PROVIDERS = [{ value: "default", label: "Default email app" }, { value: "gmail", label: "Gmail" }, { value: "outlook", label: "Outlook" }, { value: "yahoo", label: "Yahoo Mail" }];
const TONES = ["professional", "casual", "friendly", "formal", "persuasive", "concise"].map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1) }));
const LANGUAGES = ["English", "Spanish", "French", "German", "Hindi"];
const COUNTRIES = [
  { name: "India", flag: "🇮🇳", dialCode: "+91", min: 10, max: 10 }, { name: "United States", flag: "🇺🇸", dialCode: "+1", min: 10, max: 10 },
  { name: "United Kingdom", flag: "🇬🇧", dialCode: "+44", min: 9, max: 10 }, { name: "Canada", flag: "🇨🇦", dialCode: "+1", min: 10, max: 10 },
  { name: "Australia", flag: "🇦🇺", dialCode: "+61", min: 9, max: 9 }, { name: "United Arab Emirates", flag: "🇦🇪", dialCode: "+971", min: 9, max: 9 },
  { name: "Singapore", flag: "🇸🇬", dialCode: "+65", min: 8, max: 8 }, { name: "Japan", flag: "🇯🇵", dialCode: "+81", min: 9, max: 10 },
  { name: "Germany", flag: "🇩🇪", dialCode: "+49", min: 10, max: 11 }, { name: "France", flag: "🇫🇷", dialCode: "+33", min: 9, max: 9 },
  { name: "South Africa", flag: "🇿🇦", dialCode: "+27", min: 9, max: 9 }, { name: "Brazil", flag: "🇧🇷", dialCode: "+55", min: 10, max: 11 },
];
const QUICK_PROMPTS = [
  { label: "Follow-up", text: "Write a follow-up email to a client regarding the project proposal." },
  { label: "Proposal", text: "Write an email presenting a project proposal to a prospective client." },
  { label: "Meeting Reminder", text: "Write a friendly reminder email about an upcoming meeting." },
  { label: "Thank You", text: "Write a thank-you email to a client for their business." },
];

function SectionLabel({ children }) { return <label className="wa-label">{children}</label>; }
function SelectField({ icon: Icon, ...props }) {
  return <div className="wa-select-wrap">{Icon ? <Icon size={18} aria-hidden="true" /> : null}<Select hideLabel {...props} /><ChevronDown className="wa-select-chevron" size={16} aria-hidden="true" /></div>;
}

export default function WritingAssistant() {
  usePageTitle("Writing Assistant");
  const toast = useToast();
  const [mode, setMode] = useState("email");
  const [emailMode, setEmailMode] = useState("ai");
  const [config, setConfig] = useState(null);
  const [configLoading, setConfigLoading] = useState(true);
  const [models, setModels] = useState([]);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [modelsError, setModelsError] = useState(null);
  const [emailModel, setEmailModel] = useState("");
  const [to, setTo] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [bodyHtml, setBodyHtml] = useState("");
  const [prompt, setPrompt] = useState("");
  const [tone, setTone] = useState("professional");
  const [language, setLanguage] = useState("English");
  const [provider, setProvider] = useState("default");
  const [generating, setGenerating] = useState(false);
  const [waModel, setWaModel] = useState("");
  const [waPrompt, setWaPrompt] = useState("");
  const [waMessage, setWaMessage] = useState("");
  const [waMessageHtml, setWaMessageHtml] = useState("");
  const [waCountry, setWaCountry] = useState(COUNTRIES[0]);
  const [waPhone, setWaPhone] = useState("");
  const [waPhoneError, setWaPhoneError] = useState("");
  const [waGenerating, setWaGenerating] = useState(false);
  const hasKey = Boolean(config?.hasKey);

  useEffect(() => { loadConfig(); }, []);
  async function loadConfig() {
    setConfigLoading(true);
    try {
      const data = await getProviderConfig();
      setConfig(data); setModels(data.availableModels || []); setEmailModel(data.models?.email || ""); setWaModel(data.models?.whatsapp || "");
    } catch (error) { toast.error(error.message || "Failed to load AI configuration."); } finally { setConfigLoading(false); }
  }
  async function refreshModels() {
    setModelsLoading(true); setModelsError(null);
    try { const result = await fetchModels(); setModels(result.models || []); toast.success("Models refreshed."); }
    catch (error) { setModelsError(error.message || "Failed to refresh models."); }
    finally { setModelsLoading(false); }
  }
  async function handleSelectModel(purpose, modelId) {
    if (purpose === "email") setEmailModel(modelId); else setWaModel(modelId);
    try { await selectModel(purpose, modelId); setConfig((current) => ({ ...current, models: { ...current?.models, [purpose]: modelId } })); }
    catch (error) { toast.error(error.message || "Failed to select model."); }
  }
  async function handleGenerate() {
    if (!hasKey) return toast.error("No AI provider configured. Set one up in Settings first.");
    if (!prompt.trim()) return toast.error("Please describe what the email should say.");
    if (!emailModel) return toast.error("No model selected for email writing. Select one in Settings.");
    setGenerating(true);
    try { const result = await generateEmail({ prompt, modelId: emailModel, tone, language }); const generated = splitEmail(result); setSubject(generated.subject); setBody(generated.body); setBodyHtml(generated.body); toast.success("Email drafted."); }
    catch (error) { toast.error(error.message || "Couldn't draft the email."); } finally { setGenerating(false); }
  }
  function handleSend() {
    if (!to.trim()) return toast.error("Please enter a recipient email address.");
    if (!subject.trim() && !body.trim()) return toast.error("Please enter a subject or message body.");
    const url = providerUrl(provider, { to, subject, body });
    if (provider === "default") {
      // mailto links should be handed to the operating system directly;
      // window.open is commonly blocked as a popup and leaves the user on the page.
      window.location.href = url;
    } else {
      window.open(url, "_blank", "noopener");
      toast.success("Opened in your email provider.");
    }
  }
  function handleClear() { setTo(""); setSubject(""); setBody(""); setBodyHtml(""); setPrompt(""); }
  async function handleGenerateWhatsApp() {
    if (!hasKey) return toast.error("No AI provider configured. Set one up in Settings first.");
    if (!waPrompt.trim()) return toast.error("Please describe what the message should say.");
    if (!waModel) return toast.error("No model selected for WhatsApp. Select one in Settings.");
    setWaGenerating(true);
    try { const result = await generateWhatsApp({ prompt: waPrompt, modelId: waModel, tone, language }); const content = result.content || ""; setWaMessage(content); setWaMessageHtml(content); toast.success("WhatsApp message drafted."); }
    catch (error) { toast.error(error.message || "Couldn't draft the WhatsApp message."); } finally { setWaGenerating(false); }
  }
  function handleSendWhatsApp() {
    const digits = waPhone.replace(/\D/g, "").replace(/^0+/, "");
    if (!digits || digits.length < waCountry.min || digits.length > waCountry.max) { setWaPhoneError(`Enter a valid ${waCountry.name} phone number.`); return toast.error("Please enter a valid recipient number."); }
    if (!waMessage.trim()) return toast.error("Please write or generate a message first.");
    const phone = `${waCountry.dialCode.replace("+", "")}${digits}`; const url = `https://wa.me/${phone}?text=${encodeURIComponent(waMessage)}`;
    window.open(url, "_blank", "noopener"); toast.success("Opened in WhatsApp.");
  }
  const modelOptions = models.map((m) => ({ value: m.id, label: `${m.name}${m.isFree ? " (free)" : ""}` }));

  return <div className="writing-assistant-page">
    <header className="wa-page-header"><div className="wa-title-icon"><Edit3 size={28} /></div><div><h1>Writing Assistant</h1><p>Compose professional emails with AI or write them manually.</p></div></header>
    <nav className="wa-tabs" aria-label="Writing assistant type"><button className={cn({ active: mode === "email" })} onClick={() => setMode("email")} type="button"><Mail size={20} /> Email Writer</button><button className={cn({ active: mode === "whatsapp" })} onClick={() => setMode("whatsapp")} type="button"><MessageCircle size={20} /> WhatsApp Writer</button></nav>
    {configLoading ? <Card className="p-8"><div className="h-64 animate-pulse rounded bg-slate-100" /></Card> : mode === "email" ? <main className="wa-email-workspace">
      <div className="wa-mode-grid"><button type="button" className={cn("wa-mode-card", { active: emailMode === "ai" })} onClick={() => setEmailMode("ai")}><Sparkles size={29} /><span><strong>Generate with AI</strong><small>Use AI to create your email.</small></span></button><button type="button" className={cn("wa-mode-card", { active: emailMode === "manual" })} onClick={() => setEmailMode("manual")}><Edit3 size={29} /><span><strong>Write Manually</strong><small>Compose your own email.</small></span></button></div>
      {emailMode === "ai" && <section className="wa-ai-config"><div className="wa-controls"><div><SectionLabel>Select Model</SectionLabel><SelectField icon={Sparkles} value={emailModel} onChange={(e) => handleSelectModel("email", e.target.value)} options={modelOptions} placeholder="Select model..." disabled={!models.length} /></div><div><SectionLabel>Tone</SectionLabel><SelectField icon={Smile} value={tone} onChange={(e) => setTone(e.target.value)} options={TONES} /></div><div><SectionLabel>Language</SectionLabel><SelectField icon={Globe2} value={language} onChange={(e) => setLanguage(e.target.value)} options={LANGUAGES} /></div><div className="wa-quick-prompts"><SectionLabel>Quick Prompts</SectionLabel><div>{QUICK_PROMPTS.map((item) => <button key={item.label} type="button" onClick={() => setPrompt(item.text)}>{item.label}</button>)}</div></div></div><div className="wa-prompt-row"><div><SectionLabel>Your Prompt</SectionLabel><Textarea hideLabel value={prompt} onChange={(e) => setPrompt(e.target.value.slice(0, 1000))} rows={3} maxLength={1000} placeholder="Describe the email you want to create. For example: Write a follow-up email to a client regarding the project proposal..." /><span className="wa-counter">{prompt.length} / 1000</span></div><Button onClick={handleGenerate} disabled={generating || !hasKey || !prompt.trim() || !emailModel} className="wa-generate-button">{generating ? <RefreshCw className="animate-spin" size={18} /> : <Sparkles size={18} />}{generating ? "Generating..." : "Generate Email"}</Button></div>{!hasKey && <p className="wa-hint">Configure an AI provider in Settings to enable generation.</p>}{modelsError && <p className="wa-error">{modelsError} <button type="button" onClick={refreshModels}>Retry</button></p>}</section>}
      <div className="wa-divider"><span>OR</span></div><section className="wa-editor-section"><div className="wa-recipient-row"><Input label="To" type="email" value={to} onChange={(e) => setTo(e.target.value)} placeholder="recipient@example.com" /><button type="button" className="wa-refresh" onClick={refreshModels} disabled={modelsLoading} title="Refresh available models"><RefreshCw size={15} className={cn({ "animate-spin": modelsLoading })} /> Refresh models</button></div><Input label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Enter email subject..." /><EmailEditor value={bodyHtml} onChange={(html, text) => { setBodyHtml(html); setBody(text); }} placeholder="Start writing your email..." /></section><footer className="wa-email-actions"><div><SelectField value={provider} onChange={(e) => setProvider(e.target.value)} options={PROVIDERS} /><button type="button" className="wa-clear" onClick={handleClear}><X size={15} /> Clear</button></div><Button onClick={handleSend} disabled={!to.trim() || (!subject.trim() && !body.trim())}><Send size={17} /> Send Email</Button></footer>
    </main> : <WhatsAppWriter models={modelOptions} model={waModel} setModel={(value) => handleSelectModel("whatsapp", value)} hasKey={hasKey} prompt={waPrompt} setPrompt={setWaPrompt} message={waMessage} setMessage={setWaMessage} messageHtml={waMessageHtml} setMessageHtml={setWaMessageHtml} generating={waGenerating} onGenerate={handleGenerateWhatsApp} onSend={handleSendWhatsApp} tone={tone} setTone={setTone} language={language} setLanguage={setLanguage} country={waCountry} setCountry={(value) => { setWaCountry(value); setWaPhoneError(""); }} phone={waPhone} setPhone={(value) => { setWaPhone(value); setWaPhoneError(""); }} phoneError={waPhoneError} />}
  </div>;
}

function WhatsAppWriter({ models, model, setModel, hasKey, prompt, setPrompt, message, setMessage, messageHtml, setMessageHtml, generating, onGenerate, onSend, tone, setTone, language, setLanguage, country, setCountry, phone, setPhone, phoneError }) {
  const [writerMode, setWriterMode] = useState("ai");
  const [presets, setPresets] = useState(() => { try { return typeof window === "undefined" ? [] : JSON.parse(window.localStorage.getItem("socialdev-whatsapp-presets") || "[]"); } catch { return []; } });
  const [showPresetForm, setShowPresetForm] = useState(false);
  const [presetName, setPresetName] = useState("");
  const [presetText, setPresetText] = useState("");
  const [countryQuery, setCountryQuery] = useState(`${country.flag} ${country.name} (${country.dialCode})`);
  const filteredCountries = COUNTRIES.filter((item) => `${item.name} ${item.dialCode}`.toLowerCase().includes(countryQuery.toLowerCase()));
  const validNumber = phone.replace(/\D/g, "").replace(/^0+/, "").length >= country.min && phone.replace(/\D/g, "").replace(/^0+/, "").length <= country.max;
  function usePreset(preset) { setPrompt(preset.text); setMessage(preset.text); setMessageHtml(preset.text); setWriterMode("manual"); }
  function savePreset() {
    if (!presetName.trim() || !presetText.trim()) return;
    const next = [...presets, { id: Date.now(), name: presetName.trim(), text: presetText.trim() }];
    setPresets(next); window.localStorage.setItem("socialdev-whatsapp-presets", JSON.stringify(next)); setPresetName(""); setPresetText(""); setShowPresetForm(false); usePreset(next[next.length - 1]);
  }
  return <main className="wa-whatsapp-workspace">
    <div className="wa-mode-grid"><button type="button" className={cn("wa-mode-card", { active: writerMode === "ai" })} onClick={() => setWriterMode("ai")}><Sparkles size={29} /><span><strong>Generate with AI</strong><small>Let AI create your WhatsApp message.</small></span>{writerMode === "ai" && <Check className="wa-mode-check" size={21} />}</button><button type="button" className={cn("wa-mode-card", { active: writerMode === "manual" })} onClick={() => setWriterMode("manual")}><Edit3 size={29} /><span><strong>Write Manually</strong><small>Compose your own WhatsApp message.</small></span></button></div>
    <div className={cn("wa-whatsapp-columns", { manual: writerMode === "manual" })}>
      {writerMode === "ai" ? <section className="wa-whatsapp-ai"><div className="wa-whatsapp-card-heading"><Sparkles size={25} /><div><h2>Generate with AI</h2><p>Let AI craft the perfect WhatsApp message for you.</p></div></div><div className="wa-controls"><div><SectionLabel>AI Model</SectionLabel><SelectField icon={Sparkles} value={model} onChange={(e) => setModel(e.target.value)} options={models} placeholder="Select model..." disabled={!models.length} /></div><div><SectionLabel>Tone</SectionLabel><SelectField icon={Smile} value={tone} onChange={(e) => setTone(e.target.value)} options={TONES} /></div><div><SectionLabel>Language</SectionLabel><SelectField icon={Globe2} value={language} onChange={(e) => setLanguage(e.target.value)} options={LANGUAGES} /></div></div><div className="wa-whatsapp-prompt"><SectionLabel>Your Prompt</SectionLabel><Textarea hideLabel value={prompt} onChange={(e) => setPrompt(e.target.value.slice(0, 500))} maxLength={500} rows={4} placeholder="Describe the WhatsApp message you want to create..." /><span>{prompt.length} / 500</span></div><SectionLabel>Quick Prompts</SectionLabel><div className="wa-whatsapp-quick">{[{ label: "Follow-up", text: "Write a friendly follow-up WhatsApp message to a client about their project proposal." }, { label: "Thank You", text: "Write a warm thank-you WhatsApp message to a client for their business." }, { label: "Meeting Reminder", text: "Write a concise WhatsApp meeting reminder for a client." }].map((item) => <button type="button" key={item.label} onClick={() => setPrompt(item.text)}>{item.label}</button>)}</div><Button onClick={onGenerate} disabled={generating || !hasKey || !prompt.trim() || !model} className="wa-full-button">{generating ? <RefreshCw className="animate-spin" size={18} /> : <Sparkles size={18} />}{generating ? "Generating..." : "Generate Message"}</Button></section> : <section className="wa-manual-intro"><Edit3 size={25} /><h2>Write Manually</h2><p>Compose your own WhatsApp message.</p><div className="wa-manual-preset-actions"><button type="button" onClick={() => setShowPresetForm((value) => !value)}><Plus size={15} /> Add preset</button></div>{showPresetForm && <div className="wa-preset-form"><Input hideLabel value={presetName} onChange={(e) => setPresetName(e.target.value)} placeholder="Preset name" /><Textarea hideLabel value={presetText} onChange={(e) => setPresetText(e.target.value)} rows={3} placeholder="Write the preset WhatsApp message..." /><div><button type="button" onClick={() => setShowPresetForm(false)}>Cancel</button><Button size="sm" onClick={savePreset} disabled={!presetName.trim() || !presetText.trim()}>Save preset</Button></div></div>}{presets.length > 0 && <div className="wa-manual-presets"><span>Saved presets</span>{presets.map((item) => <button type="button" key={item.id} onClick={() => usePreset(item)}>{item.name}</button>)}</div>}</section>}
      <section className="wa-whatsapp-editor"><div className="wa-whatsapp-card-heading"><Edit3 size={25} /><div><h2>Your WhatsApp Message</h2><p>{writerMode === "ai" ? "Review and edit your message before sending." : "Write your message directly."}</p></div></div><SectionLabel>Recipient Number</SectionLabel><div className="wa-phone-row"><div className="wa-country-picker"><input aria-label="Search country" value={countryQuery} onChange={(e) => setCountryQuery(e.target.value)} placeholder="Search country" />{countryQuery && filteredCountries.length > 0 && <div className="wa-country-options">{filteredCountries.map((item) => <button type="button" key={`${item.name}-${item.dialCode}`} onClick={() => { setCountry(item); setCountryQuery(`${item.flag} ${item.name} (${item.dialCode})`); }}><span>{item.flag}</span>{item.name}<b>{item.dialCode}</b></button>)}</div>}</div><Input hideLabel type="tel" inputMode="numeric" value={phone} onChange={(e) => setPhone(e.target.value.replace(/[^0-9\s()-]/g, ""))} placeholder="Enter phone number" /><span className={cn("wa-number-status", { valid: validNumber })}>{validNumber ? <><Check size={16} /> Valid number</> : phoneError ? phoneError : ""}</span></div><EmailEditor value={messageHtml} onChange={(html, text) => { setMessageHtml(html); setMessage(text); }} placeholder="Write your WhatsApp message here..." /><div className="wa-message-footer"><span>{message.length} / 1000</span><Button onClick={onSend} disabled={!message.trim() || !validNumber}><Send size={17} /> Send Message</Button></div></section>
    </div>
  </main>;
}
