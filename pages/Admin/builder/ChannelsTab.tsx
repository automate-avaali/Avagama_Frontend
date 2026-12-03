
import React from 'react';
import { AgentChannel } from '../../../types/standalone';
import { Globe, MessageSquare, Share2, ExternalLink, Copy, QrCode, Rocket, Loader2, Key, Plus, Trash2 } from 'lucide-react';
import toast from '../../../components/studio/notify';
import { apiService } from '../../../services/api';

interface ChannelsTabProps {
  channels: AgentChannel[];
  agentId: string;
  slug: string;
  shareToken?: string;
  deployment?: {
    is_deployed: boolean;
    slug: string;
    public_url: string;
    deployed_at: string;
    undeployed_at?: string | null;
    deploy_count: number;
    chat_count: number;
    last_chat_at?: string;
  };
  onToggle: (type: AgentChannel['type']) => void;
  onDeploy: (slug?: string) => Promise<void>;
  onUndeploy: () => Promise<void>;
}

// Public-facing frontend URL used for shareable links (so they work when opened outside this dev host).
// Env-driven — set VITE_PUBLIC_APP_URL to switch (e.g. Netlify → EC2) with no code change.
const PUBLIC_APP_URL = ((import.meta as any).env?.VITE_PUBLIC_APP_URL as string) || 'https://www.avagama.dev';

const CHANNELS = [
  { type: 'web', name: 'Web Widget', icon: <Globe size={20} />, desc: 'Embed on your website as a chat bubble or full page.' },
  { type: 'whatsapp', name: 'WhatsApp Business', icon: <MessageSquare size={20} />, desc: 'Connect to Official WhatsApp Business API.' },
  { type: 'instagram', name: 'Instagram DM', icon: <MessageSquare size={20} />, desc: 'Automate support on your Instagram Business profile.' },
  { type: 'slack', name: 'Slack Bot', icon: <MessageSquare size={20} />, desc: 'Direct internal tool for company-wide productivity.' },
  // Card only for now: the backend does not store a 'velocious' channel yet, so it is not toggled or saved.
  { type: 'velocious', name: 'Publish to Velocious', icon: <img src="/Velocious%20Logo%20Green.png" alt="Velocious" className="h-5 w-auto object-contain" />, desc: 'Publish your agent to the Velocious platform.', comingSoon: true, wideIcon: true }
];

const ChannelsTab: React.FC<ChannelsTabProps> = ({ 
  channels, 
  agentId, 
  slug, 
  shareToken, 
  deployment, 
  onToggle,
  onDeploy,
  onUndeploy
}) => {
  const getChannel = (type: string) => channels.find(c => c.type === type);
  const [isDeploying, setIsDeploying] = React.useState(false);
  const [isConfirmingUndeploy, setIsConfirmingUndeploy] = React.useState(false);
  const [customSlug, setCustomSlug] = React.useState('');
  const [showAdvanced, setShowAdvanced] = React.useState(false);

  // ---- Programmatic API keys (owner-side management for deployed agents) ----
  const [keys, setKeys] = React.useState<any[]>([]);
  const [invokeUrl, setInvokeUrl] = React.useState('');
  const [loadingKeys, setLoadingKeys] = React.useState(false);
  const [showCreate, setShowCreate] = React.useState(false);
  const [creating, setCreating] = React.useState(false);
  const [keyName, setKeyName] = React.useState('');
  const [keyRate, setKeyRate] = React.useState(60);
  const [createdKey, setCreatedKey] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (deployment?.is_deployed && agentId && agentId !== 'new') fetchKeys();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deployment?.is_deployed, agentId]);

  const fetchKeys = async () => {
    setLoadingKeys(true);
    try {
      const res = await apiService.agentApi.keys.list(agentId);
      if (res.success) {
        setKeys(res.data || []);
        if (res.invoke_url) setInvokeUrl(res.invoke_url);
      }
    } catch (e: any) {
      toast.error(e?.message || 'Failed to load API keys');
    } finally {
      setLoadingKeys(false);
    }
  };

  const createKey = async () => {
    setCreating(true);
    try {
      const res = await apiService.agentApi.keys.create(agentId, { name: keyName.trim() || 'API key', rate_limit_per_min: Number(keyRate) || 60 });
      if (res.success && res.data) {
        setCreatedKey(res.data.key);
        if (res.data.invoke_url) setInvokeUrl(res.data.invoke_url);
        setShowCreate(false);
        setKeyName('');
        setKeyRate(60);
        fetchKeys();
      } else {
        throw new Error(res?.message || 'Failed to create key');
      }
    } catch (e: any) {
      toast.error(e?.message || 'Failed to create API key');
    } finally {
      setCreating(false);
    }
  };

  const revokeKey = async (keyId: string) => {
    try {
      const res = await apiService.agentApi.keys.revoke(agentId, keyId);
      if (res.success) {
        toast.success('API key revoked');
        fetchKeys();
      }
    } catch (e: any) {
      toast.error(e?.message || 'Failed to revoke key');
    }
  };

  const copyText = (t: string) => { navigator.clipboard.writeText(t); toast.success('Copied!'); };

  // When deployed, the public chat is keyed by the DEPLOYMENT slug (not the agent's internal slug).
  const shareSlug = (deployment?.is_deployed && deployment?.slug) ? deployment.slug : slug;

  const copyShareLink = (urlToCopy?: string) => {
    const url = urlToCopy || deployment?.public_url || `${PUBLIC_APP_URL}/chat/${shareSlug}${shareToken ? `?token=${shareToken}` : ''}`;
    navigator.clipboard.writeText(url);
    toast.success('Link copied!');
  };

  const handleDeploy = async () => {
    setIsDeploying(true);
    try {
      await onDeploy(customSlug || undefined);
    } finally {
      setIsDeploying(false);
    }
  };

  const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$/;

  return (
    <div className="space-y-8 animate-fadeIn pb-10">
      {/* Share & Deployment Section */}
      <section className="space-y-6">
         <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center text-[#a26da8]">
               <Share2 size={20} />
            </div>
            <div>
               <h3 className="text-[17px] font-semibold text-slate-900">Public Access & Deployment</h3>
               <p className="text-[13px] font-medium text-slate-500 mt-0.5">Control how users interact with your agent</p>
            </div>
         </div>

         <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Share Link Card */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm flex flex-col justify-between group hover:border-purple-100 transition-all">
               <div>
                  <div className="flex justify-between items-start mb-4">
                     <div className="w-12 h-12 bg-slate-50 rounded-lg flex items-center justify-center text-slate-500 group-hover:bg-purple-100 group-hover:text-[#a26da8] transition-all">
                        <Share2 size={24} />
                     </div>
                     <span className={`px-3 py-1 rounded-full text-[11.5px] font-semibold ${shareToken ? 'bg-green-50 text-green-600' : 'bg-slate-100 text-slate-500'}`}>
                        {shareToken ? 'Published' : 'Draft'}
                     </span>
                  </div>
                  <h4 className="text-[15px] font-semibold text-slate-900 mb-2">Shareable Preview Link</h4>
                  <p className="text-[13px] font-medium text-slate-500 leading-relaxed mb-4">Standard ephemeral test link for internal sharing and quick feedback.</p>
                  
                  <div className="space-y-4">
                     <div className="relative">
                        <input 
                           readOnly 
                           value={`${PUBLIC_APP_URL}/chat/${shareSlug}${shareToken ? `?token=${shareToken}` : ''}`}
                           className="w-full px-5 py-2.5 bg-white border border-slate-300 rounded-lg text-[13px] font-mono text-slate-600 outline-none pr-12 focus:border-[#a26da8]"
                        />
                        <button
                           onClick={() => copyShareLink(`${PUBLIC_APP_URL}/chat/${shareSlug}${shareToken ? `?token=${shareToken}` : ''}`)}
                           className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-slate-500 hover:text-slate-900 transition-all"
                        >
                           <Copy size={16} />
                        </button>
                     </div>
                  </div>
               </div>

               <div className="mt-5 flex gap-3">
                  <button 
                     onClick={() => window.open(`${PUBLIC_APP_URL}/chat/${shareSlug}${shareToken ? `?token=${shareToken}` : ''}`, '_blank')}
                     className="flex-1 py-2.5 bg-slate-50 text-slate-900 rounded-lg font-semibold text-[12.5px] hover:bg-slate-100 transition-all flex items-center justify-center gap-2"
                  >
                     <ExternalLink size={14} />
                     Preview Link
                  </button>
               </div>
            </div>

            {/* Production Deployment Card */}
            <div className={`rounded-xl p-6 border transition-all duration-500 flex flex-col justify-between ${
               deployment?.is_deployed 
               ? 'bg-white border-green-100 shadow-lg ' 
               : 'bg-white border-slate-200 shadow-sm'
            }`}>
               <div>
                  <div className="flex justify-between items-start mb-4">
                     <div className={`w-12 h-12 rounded-lg flex items-center justify-center transition-all ${
                        deployment?.is_deployed ? 'bg-green-50 text-green-600' : 'bg-slate-50 text-slate-500'
                     }`}>
                        <Rocket size={24} />
                     </div>
                     <span className={`px-3 py-1 rounded-full text-[11.5px] font-semibold ${
                        deployment?.is_deployed ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'
                     }`}>
                        {deployment?.is_deployed ? '● Deployed to Production' : 'Not Deployed'}
                     </span>
                  </div>
                  
                  <h4 className="text-[15px] font-semibold text-slate-900 mb-2">Deploy Agent</h4>
                  <p className="text-[13px] font-medium text-slate-500 leading-relaxed mb-4">
                     {deployment?.is_deployed 
                        ? 'Your agent index is live at a stable, slug-based production URL.' 
                        : 'Mint a stable production URL for your agent on our enterprise-grade infrastructure.'}
                  </p>

                  {deployment?.is_deployed ? (
                     <div className="space-y-4 animate-fadeIn">
                        <div>
                           <p className="text-[12.5px] font-semibold text-slate-500 mb-2">Production Slug</p>
                           <p className="text-[13px] font-mono font-medium text-slate-900 bg-slate-50 px-4 py-3 rounded-xl inline-block">{deployment.slug}</p>
                        </div>
                        <div>
                           <p className="text-[12.5px] font-semibold text-slate-500 mb-2">Public Chat URL</p>
                           <div className="relative">
                              <input 
                                 readOnly 
                                 value={deployment.public_url}
                                 className="w-full px-5 py-2.5 bg-white border border-slate-300 rounded-lg text-[13px] font-mono text-slate-600 outline-none pr-12 focus:border-[#a26da8]"
                              />
                              <button 
                                 onClick={() => copyShareLink(deployment.public_url)}
                                 className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-slate-500 hover:text-slate-900 transition-all"
                              >
                                 <Copy size={16} />
                              </button>
                           </div>
                        </div>
                        <div className="flex items-center gap-6 pt-2">
                           <div>
                              <p className="text-[11.5px] font-semibold text-slate-500 mb-1">Deployed At</p>
                              <p className="text-[12.5px] font-medium text-slate-600">{new Date(deployment.deployed_at).toLocaleDateString()} · {new Date(deployment.deployed_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                           </div>
                           <div>
                              <p className="text-[11.5px] font-semibold text-slate-500 mb-1">Active Chats</p>
                              <p className="text-[12.5px] font-medium text-slate-600">{deployment.chat_count || 0}</p>
                           </div>
                        </div>
                     </div>
                  ) : (
                     <div className="space-y-6">
                        <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
                           <button 
                              onClick={() => setShowAdvanced(!showAdvanced)}
                              className="text-[12.5px] font-semibold text-slate-500 hover:text-slate-900 transition-all"
                           >
                              {showAdvanced ? '▼ Hide Advanced Options' : '▶ Advanced Deployment Options'}
                           </button>
                           {showAdvanced && (
                              <div className="mt-4 space-y-4 animate-fadeIn">
                                 <div>
                                    <label className="text-[11.5px] font-semibold text-slate-500 mb-2 block">Custom Deployment Slug</label>
                                    <input 
                                       placeholder="e.g. dental-clinic-bot (optional)"
                                       value={customSlug}
                                       onChange={(e) => setCustomSlug(e.target.value.toLowerCase())}
                                       className="w-full p-4 bg-white border border-slate-300 rounded-lg text-[13px] font-mono text-slate-600 focus:border-[#a26da8] outline-none transition-all"
                                    />
                                    <p className="text-[11.5px] font-medium text-slate-500 mt-2">2-64 chars. Lowercase letters, digits, and hyphens only.</p>
                                 </div>
                              </div>
                           )}
                        </div>
                        <button 
                           onClick={handleDeploy}
                           disabled={isDeploying || (!!customSlug && !SLUG_RE.test(customSlug))}
                           className="w-full py-3 bg-slate-900 text-white rounded-lg font-semibold text-[13px] hover:bg-black disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm flex items-center justify-center gap-3"
                        >
                           {isDeploying ? <Loader2 size={18} className="animate-spin" /> : <Rocket size={18} />}
                           {isDeploying ? 'Deploying...' : 'Deploy Agent'}
                        </button>
                     </div>
                  )}
               </div>

               {deployment?.is_deployed && (
                  <div className="mt-5 flex gap-3 pt-6 border-t border-slate-100">
                     <button 
                        onClick={() => window.open(deployment.public_url.replace('/chat', '/info'), '_blank')}
                        className="flex-1 py-2.5 bg-slate-50 text-slate-900 rounded-xl font-semibold text-[11.5px] hover:bg-slate-100 transition-all"
                     >
                        Check Endpoints
                     </button>
                     <button 
                        onClick={() => {
                          if (isConfirmingUndeploy) {
                            onUndeploy();
                            setIsConfirmingUndeploy(false);
                          } else {
                            setIsConfirmingUndeploy(true);
                          }
                        }}
                        className={`px-4 py-2.5 border rounded-xl font-semibold text-[11.5px] transition-all ${
                          isConfirmingUndeploy 
                          ? 'bg-red-500 border-red-500 text-white hover:bg-red-600' 
                          : 'bg-white border-red-50 text-red-400 hover:bg-red-50 hover:text-red-500'
                        }`}
                        onMouseLeave={() => setIsConfirmingUndeploy(false)}
                     >
                        {isConfirmingUndeploy ? 'Confirm Undeploy?' : 'Undeploy'}
                     </button>
                  </div>
               )}
            </div>
         </div>
      </section>

      {/* Programmatic API Access (only when deployed) */}
      {deployment?.is_deployed && (
        <>
          <div className="h-px bg-slate-50" />
          <section className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-slate-900 flex items-center justify-center text-white">
                <Key size={18} />
              </div>
              <div>
                <h3 className="text-[17px] font-semibold text-slate-900">Programmatic API Access</h3>
                <p className="text-[13px] font-medium text-slate-500 mt-0.5">Let external apps call this agent with an API key</p>
              </div>
            </div>

            {createdKey && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-6 animate-fadeIn">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0"><Key size={16} /></div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-semibold text-amber-900">Copy your API key now</h4>
                    <p className="text-[13px] font-medium text-amber-700 mb-3">This is the only time the full key is shown. Store it securely — it can't be retrieved later.</p>
                    <div className="relative">
                      <input readOnly value={createdKey} className="w-full px-4 py-3 bg-white border border-amber-200 rounded-lg text-[13px] font-mono text-slate-800 outline-none pr-12 focus:border-[#a26da8]" />
                      <button onClick={() => copyText(createdKey)} className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-amber-600 hover:text-amber-900"><Copy size={16} /></button>
                    </div>
                    <button onClick={() => setCreatedKey(null)} className="mt-3 text-[12.5px] font-semibold text-amber-700 hover:underline">I've saved it — dismiss</button>
                  </div>
                </div>
              </div>
            )}

            <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-6">
              {invokeUrl && (
                <div>
                  <p className="text-[12.5px] font-semibold text-slate-500 mb-2">Invoke Endpoint (POST)</p>
                  <div className="relative">
                    <input readOnly value={invokeUrl} className="w-full px-5 py-2.5 bg-white border border-slate-300 rounded-lg text-[13px] font-mono text-slate-600 outline-none pr-12 focus:border-[#a26da8]" />
                    <button onClick={() => copyText(invokeUrl)} className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-slate-500 hover:text-slate-900"><Copy size={16} /></button>
                  </div>
                  <p className="text-[12.5px] font-medium text-slate-500 mt-2">POST <code className="text-[#a26da8]">{'{ "session_id", "message" }'}</code> with header <code className="text-[#a26da8]">Authorization: Bearer &lt;key&gt;</code>.</p>
                </div>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <h4 className="text-sm font-semibold text-slate-900">API Keys</h4>
                <button onClick={() => setShowCreate(s => !s)} className="flex items-center gap-2 px-4 py-2.5 bg-[#a26da8] text-white rounded-xl text-[12.5px] font-semibold hover:bg-[#8e5a94] transition-all">
                  <Plus size={14} /> Create Key
                </button>
              </div>

              {showCreate && (
                <div className="bg-slate-50 rounded-lg p-5 border border-slate-200 space-y-4 animate-fadeIn">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-[11.5px] font-semibold text-slate-500 block mb-1.5">Key Name</label>
                      <input value={keyName} onChange={e => setKeyName(e.target.value)} placeholder="e.g. Zapier integration" className="w-full px-4 py-3 bg-white border border-slate-300 rounded-lg text-[13px] font-normal outline-none focus:border-purple-200 focus:border-[#a26da8]" />
                    </div>
                    <div>
                      <label className="text-[11.5px] font-semibold text-slate-500 block mb-1.5">Rate Limit (per min)</label>
                      <input type="number" min={1} value={keyRate} onChange={e => setKeyRate(Number(e.target.value))} className="w-full px-4 py-3 bg-white border border-slate-300 rounded-lg text-[13px] font-normal outline-none focus:border-purple-200 focus:border-[#a26da8]" />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button onClick={() => setShowCreate(false)} className="px-4 py-2.5 text-slate-500 rounded-xl text-[12.5px] font-semibold hover:text-slate-600">Cancel</button>
                    <button onClick={createKey} disabled={creating} className="px-5 py-2.5 bg-slate-900 text-white rounded-xl text-[12.5px] font-semibold hover:bg-black disabled:opacity-50 flex items-center gap-2">
                      {creating ? <Loader2 size={14} className="animate-spin" /> : <Key size={14} />} Generate
                    </button>
                  </div>
                </div>
              )}

              {loadingKeys ? (
                <div className="py-8 flex justify-center"><Loader2 className="animate-spin text-slate-400" size={24} /></div>
              ) : keys.length === 0 ? (
                <p className="text-[13px] text-slate-500 font-medium py-4 text-center">No API keys yet. Create one to let external apps call this agent.</p>
              ) : (
                <div className="space-y-3">
                  {keys.map(k => (
                    <div key={k.id} className="flex items-center gap-4 p-4 bg-slate-50 rounded-lg border border-slate-200">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[13px] font-semibold text-slate-900">{k.name}</span>
                          <span className="text-[12.5px] font-mono text-slate-500 bg-white border border-slate-200 px-2 py-0.5 rounded">{k.key_prefix}…</span>
                          {k.is_active
                            ? <span className="text-[11px] font-semibold bg-green-50 text-green-600 px-2 py-0.5 rounded-full">Active</span>
                            : <span className="text-[11px] font-semibold bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full">Revoked</span>}
                        </div>
                        <div className="text-[11.5px] font-medium text-slate-500 mt-1">
                          {k.usage_count || 0} calls · {k.rate_limit_per_min}/min{k.last_used_at ? ` · last used ${new Date(k.last_used_at).toLocaleDateString()}` : ''}
                        </div>
                      </div>
                      {k.is_active && (
                        <button onClick={() => revokeKey(k.id)} className="p-2.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all" title="Revoke key">
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </>
      )}

      <div className="h-px bg-slate-50" />

      {/* Omnichannel Section */}
      <section className="space-y-8">
         <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-50 flex items-center justify-center text-[#4db6ac]">
               <Globe size={20} />
            </div>
            <div>
               <h3 className="text-[17px] font-semibold text-slate-900">Channel Connectivity</h3>
               <p className="text-[13px] font-medium text-slate-500 mt-0.5">Publish your agent across multiple platforms</p>
            </div>
         </div>

         <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {CHANNELS.map(ch => {
              const active = getChannel(ch.type)?.enabled;
              return (
                <div key={ch.type} className={`group p-6 rounded-xl border transition-all duration-300 ${active ? 'bg-white border-[#a26da8] shadow-lg ' : 'bg-white border-slate-200'}`}>
                   <div className="flex justify-between items-start mb-5">
                      <div className={`${ch.wideIcon ? 'px-4' : 'w-14'} h-14 rounded-lg flex items-center justify-center transition-all ${active ? 'bg-purple-100 text-[#a26da8]' : 'bg-slate-50 text-slate-500'}`}>
                         {ch.icon}
                      </div>
                      <button 
                        onClick={() => ch.comingSoon ? toast('Publishing to Velocious is coming soon.') : onToggle(ch.type as any)}
                        className={`px-5 py-2.5 rounded-full text-[11.5px] font-semibold transition-all ${
                          active 
                          ? 'bg-[#a26da8] text-white shadow-sm ' 
                          : 'bg-white border border-slate-200 text-slate-500 hover:text-slate-900'
                        }`}
                      >
                         {active ? 'Enabled' : 'Configure'}
                      </button>
                   </div>
                   <h4 className="text-[15px] font-semibold text-slate-900 mb-2 truncate">{ch.name}</h4>
                   <p className="text-[13px] font-medium text-slate-500 leading-relaxed mb-4">{ch.desc}</p>
                   
                   {active && (
                     <div className="flex items-center gap-2 pt-6 border-t border-slate-100 text-[12.5px] font-semibold text-[#a26da8]">
                        <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                        Live Connection Established
                     </div>
                   )}
                </div>
              );
            })}
         </div>
      </section>
    </div>
  );
};

export default ChannelsTab;
