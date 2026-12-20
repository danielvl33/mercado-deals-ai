 "use client";
 import { useEffect, useMemo, useState, type FormEvent } from "react";
  import { Activity, BadgePercent, Bot, ChartNoAxesCombined, CircleDollarSign, Facebook, Instagram, Link2, PackageSearch, Plus, Send, Settings2, ShieldCheck, Sparkles, Tag, TrendingUp } from "lucide-react";
 import { generateCopy } from "@/lib/ai/client";
 import { getMetaConnectionSummary } from "@/lib/meta/client";
 import type { MetaConnectionSummary } from "@/lib/meta/validation";
 import { approvePublication, enqueuePublication, listPublicationJobs } from "@/lib/publications/client";
 import type { PublicationChannel, PublicationJob } from "@/lib/publications/types";
 import { publicationRequestSchema } from "@/lib/publications/validation";
 import { createOffer, listOffers } from "@/lib/products/client";
 import type { Offer } from "@/lib/products/types";
 import { productInputSchema } from "@/lib/products/validation";
const money=(n:number)=>n.toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
export default function Home(){
  const readOnlyDemo=process.env.NEXT_PUBLIC_READ_ONLY_DEMO==="true";
  const [offers,setOffers]=useState<Offer[]>([]);
  const [dataSource,setDataSource]=useState<"mock"|"postgres">("mock");
 const [active,setActive]=useState("Visão geral");
 const [show,setShow]=useState(false);
 const [name,setName]=useState(""); const [url,setUrl]=useState(""); const [affiliateUrl,setAffiliateUrl]=useState(""); const [imageUrl,setImageUrl]=useState(""); const [price,setPrice]=useState("");
  const [formError,setFormError]=useState("");
  const [pageError,setPageError]=useState("");
   const [jobs,setJobs]=useState<PublicationJob[]>([]);
   const [queueError,setQueueError]=useState("");
   const [queueTarget,setQueueTarget]=useState<{offer:Offer;channel:PublicationChannel}|null>(null);
   const [publicationText,setPublicationText]=useState("");
   const [creativeBrief,setCreativeBrief]=useState("");
   const [copyLoading,setCopyLoading]=useState(false);
   const [metaStatus,setMetaStatus]=useState<MetaConnectionSummary|null>(null);
   const [metaError,setMetaError]=useState("");
   const [channelStatus,setChannelStatus]=useState<{whatsapp:boolean;telegram:boolean;mercadolivre:boolean;shopee:boolean}|null>(null);
   const [whatsappTarget,setWhatsappTarget]=useState<Offer|null>(null);
   const [whatsappPhone,setWhatsappPhone]=useState("");
   const [whatsappText,setWhatsappText]=useState("");
   const [whatsappConsent,setWhatsappConsent]=useState(false);
   const [whatsappError,setWhatsappError]=useState("");
   const [destinationId,setDestinationId]=useState("");
   const [programApproval,setProgramApproval]=useState(false);
   useEffect(()=>{
    let mounted=true;
    void listOffers().then(value=>{if(mounted){setOffers(value.offers);setDataSource(value.source)}}).catch(error=>{if(mounted)setPageError(error instanceof Error?error.message:"Não foi possível carregar as ofertas.")});
    if(!readOnlyDemo){
     void listPublicationJobs().then(value=>{if(mounted)setJobs(value)}).catch(error=>{if(mounted)setQueueError(error instanceof Error?error.message:"Não foi possível carregar a fila.")});
     void getMetaConnectionSummary().then(value=>{if(mounted)setMetaStatus(value)}).catch(error=>{if(mounted)setMetaError(error instanceof Error?error.message:"Não foi possível verificar a conexão Meta.")});
     void fetch("/api/channels/status",{cache:"no-store"}).then(response=>response.ok?response.json():null).then(value=>{if(mounted&&value)setChannelStatus(value)}).catch(()=>undefined);
    }
    return()=>{mounted=false}
   },[]);
 const ready=offers.filter(o=>o.status==="Pronta").length;
 const nav=[["Visão geral",Activity],["Ofertas",BadgePercent],["Publicações",Send],["Canais",Link2],["Relatórios",ChartNoAxesCombined],["Configurações",Settings2]] as const;
  const add=async(event:FormEvent<HTMLFormElement>)=>{
   event.preventDefault();
   const parsed=productInputSchema.safeParse({name,sourceUrl:url,affiliateUrl,imageUrl,price});
   if(!parsed.success){setFormError(parsed.error.issues[0]?.message??"Confira os dados informados.");return}
   try{const offer=await createOffer(parsed.data);setOffers(p=>[offer,...p]);setName("");setUrl("");setAffiliateUrl("");setImageUrl("");setPrice("");setFormError("");setShow(false);setActive("Ofertas")}catch(error){setFormError(error instanceof Error?error.message:"Não foi possível salvar a oferta.")}
  };
  const generateMercadoLivreLink=async()=>{
   if(!url){setFormError("Informe o link original do Mercado Livre.");return}
   try{
    const response=await fetch("/api/affiliate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({platform:"mercadolivre",productUrl:url})});
    const payload=await response.json();
    if(!response.ok)throw new Error(payload.error||"Não foi possível gerar o link.");
    setAffiliateUrl(payload.affiliateUrl);setFormError("");
   }catch(error){setFormError(error instanceof Error?error.message:"Não foi possível gerar o link.");}
  };
  const enqueue=async(event:FormEvent<HTMLFormElement>)=>{
   event.preventDefault();
   if(!queueTarget)return;
   const parsed=publicationRequestSchema.safeParse({offerId:queueTarget.offer.id,channel:queueTarget.channel,destinationId,programApproved:programApproval,content:publicationText});
   if(!parsed.success){setQueueError(parsed.error.issues[0]?.message??"Confira o texto da publicação.");return}
   try{
    const result=await enqueuePublication(parsed.data);
    setQueueError(result.duplicate?"Esta oferta já está enfileirada para este canal.":"Publicação adicionada para revisão humana.");
    setJobs(current=>result.duplicate?current:[result.job,...current]);
    setQueueTarget(null);setPublicationText("");setDestinationId("");setProgramApproval(false);
   }catch(error){setQueueError(error instanceof Error?error.message:"Não foi possível enfileirar a publicação.")}
  };
  const getDestinations=(channel:PublicationChannel)=>{
   if(!metaStatus?.connected)return[];
   return channel==="instagram"
    ?metaStatus.pages.flatMap(page=>page.instagramBusinessAccount?[{id:page.instagramBusinessAccount.id,label:`${page.instagramBusinessAccount.username?`@${page.instagramBusinessAccount.username}`:page.instagramBusinessAccount.id} · ${page.name}`}]:[])
    :metaStatus.pages.map(page=>({id:page.id,label:page.name}));
  };
  const beginQueue=(offer:Offer,channel:PublicationChannel)=>{
   const destinations=getDestinations(channel);
   setQueueTarget({offer,channel});setDestinationId(destinations.length===1?destinations[0]!.id:"");setProgramApproval(false);setQueueError("");setPublicationText("");setCreativeBrief("");
  };
  const approve=async(jobId:string)=>{
   try{const updated=await approvePublication(jobId);setJobs(current=>current.map(job=>job.id===updated.id?updated:job));setQueueError("Revisão registrada. A publicação aguarda uma integração de envio.");}
   catch(error){setQueueError(error instanceof Error?error.message:"Não foi possível registrar a revisão.")}
  };
  const publish=async(job:PublicationJob)=>{
   try{
    const response=await fetch(job.channel==="instagram"?"/api/publish/instagram":"/api/publish/facebook",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({jobId:job.id})});
    const payload=await response.json();
    if(!response.ok)throw new Error(payload.error||"Não foi possível publicar.");
    setQueueError(`Publicação realizada: ${payload.publishedUrl}`);
    setJobs(current=>current.map(item=>item.id===job.id?{...item,status:"published"}:item));
   }catch(error){setQueueError(error instanceof Error?error.message:"Não foi possível publicar.");}
  };
  const sendWhatsApp=async(event:FormEvent<HTMLFormElement>)=>{
   event.preventDefault();
   if(!whatsappTarget)return;
   setWhatsappError("");
   try{
    const response=await fetch("/api/publish/whatsapp",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({offerId:whatsappTarget.id,to:whatsappPhone,text:whatsappText,recipientConsent:whatsappConsent})});
    const payload=await response.json();
    if(!response.ok)throw new Error(payload.error||"Não foi possível enviar pelo WhatsApp.");
    setWhatsappTarget(null);setWhatsappPhone("");setWhatsappText("");setWhatsappConsent(false);
    setQueueError(`WhatsApp enviado. Message ID: ${payload.messageId}`);
   }catch(error){setWhatsappError(error instanceof Error?error.message:"Não foi possível enviar pelo WhatsApp.");}
  };
  const suggestCopy=async()=>{
   if(!queueTarget)return;
   setCopyLoading(true);setQueueError("");
   try{
    const suggestion=await generateCopy(queueTarget.offer.id);
    setPublicationText([suggestion.caption,suggestion.hashtags.join(" ")].filter(Boolean).join("\n\n"));
    setCreativeBrief(suggestion.creativeBrief);
   }catch(error){setQueueError(error instanceof Error?error.message:"Não foi possível gerar a sugestão.")}
   finally{setCopyLoading(false)}
  };
 const stats=useMemo(()=>[{label:"Ofertas cadastradas",value:String(offers.length),sub:"Produtos no seu catálogo",icon:PackageSearch},{label:"Prontas para publicar",value:String(ready),sub:"Aguardando canal conectado",icon:Sparkles},{label:"Publicações realizadas",value:"0",sub:"Integrações ainda não conectadas",icon:Send},{label:"Comissões registradas",value:"—",sub:"Aguardando dados oficiais",icon:CircleDollarSign}], [offers,ready]);
 return <main className="shell">
  <aside className="sidebar"><div className="brand"><div className="brandIcon"><Tag size={21}/></div><div><b>MERCADO DEALS</b><small>AI · AFFILIATE STUDIO</small></div></div>
   <div className="workspace"><span className="dot"/> {dataSource==="postgres"?"Banco Postgres conectado":"Ambiente de demonstração (mock)"}</div>
   <p className="navLabel">MENU PRINCIPAL</p>{nav.map(([label,Icon])=><button key={label} onClick={()=>setActive(label)} className={"navItem "+(active===label?"selected":"")}><Icon size={18}/>{label}</button>)}
   <div className="sidebarBottom"><div className="avatar">MD</div><div><b>Minha operação</b><small>Afiliado Mercado Livre</small></div></div>
  </aside>
  <section className="content"><header><div><span className="eyebrow">CENTRAL DE OPERAÇÕES</span><h1>{active}</h1><p className="muted">Gerencie suas ofertas e conteúdos em um só lugar.</p></div><div className="headerRight"><span className="status"><i/> {readOnlyDemo?"Demo público":"Sistema em configuração"}</span>{readOnlyDemo?<span className="pill">Somente leitura</span>:<button className="primary" onClick={()=>setShow(true)}><Plus size={17}/> Adicionar oferta</button>}</div></header>
   <div className="notice"><ShieldCheck size={19}/><div><b>{readOnlyDemo?"Demo público somente leitura":"Modo seguro ativado"}</b><p>{readOnlyDemo?"Os dados exibidos são fictícios. Edição, conexões e publicações estão desativadas.":"Esta versão é um protótipo. Nenhuma publicação real será feita e nenhuma comissão é estimada sem dados oficiais."}</p></div></div>
   {pageError&&<p role="alert" className="fieldError">{pageError}</p>}
   <div className="stats">{stats.map(({label,value,sub,icon:Icon})=><article className="stat" key={label}><div className="statTop"><span>{label}</span><Icon size={18}/></div><strong>{value}</strong><small>{sub}</small></article>)}</div>
   <div className="gridMain"><article className="panel offersPanel"><div className="panelHead"><div><h2>Ofertas recentes</h2><p>Produtos adicionados à sua central</p></div><button className="textButton" onClick={()=>setActive("Ofertas")}>Ver todas</button></div>
    <div className="tableWrap"><table><thead><tr><th>PRODUTO</th><th>PREÇO</th><th>COMISSÃO*</th><th>STATUS</th>{!readOnlyDemo&&<th>AÇÕES</th>}</tr></thead><tbody>{offers.slice(0,5).map(o=><tr key={o.id}><td><b>{o.name}</b><small>{o.category} · {o.affiliateUrl?"Link afiliado pronto":"Falta link afiliado"}{o.imageUrl?" · Imagem pronta":" · Instagram exige imagem"}</small></td><td>{money(o.price)}</td><td>{o.commission?money(o.commission):"A confirmar"}</td><td><span className={"pill "+o.status.toLowerCase()}>{o.status}</span></td>{!readOnlyDemo&&<td><div className="queueActions"><button type="button" className="queueButton" aria-label={`Enfileirar ${o.name} no Instagram`} disabled={!o.affiliateUrl||!o.imageUrl||!metaStatus?.connected||!metaStatus.pages.some(page=>page.instagramBusinessAccount)} title={!o.affiliateUrl?"Informe um link de afiliado validado":!o.imageUrl?"Informe uma imagem pública para o Instagram":"Conecte um Instagram profissional"} onClick={()=>beginQueue(o,"instagram")}>IG</button><button type="button" className="queueButton" aria-label={`Enfileirar ${o.name} na Página do Facebook`} disabled={!o.affiliateUrl||!metaStatus?.connected||!metaStatus.pages.length} title={!o.affiliateUrl?"Informe um link de afiliado validado":"Conecte uma Página do Facebook"} onClick={()=>beginQueue(o,"facebook_page")}><span className="desktopChannelLabel">Página</span><span className="mobileChannelLabel">FB</span></button><button type="button" className="queueButton" aria-label={`Enviar ${o.name} pelo WhatsApp`} disabled={!o.affiliateUrl||!channelStatus?.whatsapp} title={!o.affiliateUrl?"Informe um link de afiliado validado":!channelStatus?.whatsapp?"Configure o WhatsApp Cloud API":"Enviar oferta por WhatsApp"} onClick={()=>{setWhatsappTarget(o);setWhatsappText(`Confira esta oferta: ${o.name} por ${money(o.price)}.`);setWhatsappConsent(false);setWhatsappError("");}}>WA</button></div></td>}</tr>)}</tbody></table></div><small className="footnote">* Valores ilustrativos para demonstração, não representam comissão real.</small>
   </article><article className="panel"><div className="panelHead"><div><h2>Conexões sociais</h2><p>Canais previstos para publicação</p></div></div>
    <div className="channel"><div className="channelIcon insta"><Instagram size={19}/></div><div><b>Instagram profissional</b><small>Criador/Empresa vinculado a uma Página do Facebook</small></div><span className={"pill "+(metaStatus?.connected&&metaStatus.pages.some(page=>page.instagramBusinessAccount)?"":"pending")}>{metaStatus?.connected&&metaStatus.pages.some(page=>page.instagramBusinessAccount)?"Conectado":"Pendente"}</span></div>
    <div className="channel"><div className="channelIcon face"><Facebook size={19}/></div><div><b>Página do Facebook</b><small>Conta que você autorizou no fluxo Meta</small></div><span className={"pill "+(metaStatus?.connected&&metaStatus.pages.length?"":"pending")}>{metaStatus?.connected&&metaStatus.pages.length?"Conectada":"Pendente"}</span></div>
    {metaError&&<p role="status" className="fieldError">{metaError}</p>}
    {readOnlyDemo?<p className="muted tiny">Conexões externas desativadas nesta demonstração pública.</p>:<a className="textButton connectMeta" href="/api/meta/connect">Conectar Instagram profissional e Página via Meta</a>}
    <div className="channel"><div className="channelIcon"><Send size={18}/></div><div><b>WhatsApp Business</b><small>Cloud API oficial; envia apenas com consentimento</small></div><span className={"pill "+(channelStatus?.whatsapp?"published":"pending")}>{channelStatus?.whatsapp?"Conectado":"Pendente"}</span></div>
    <div className="channel"><div className="channelIcon"><Send size={18}/></div><div><b>Telegram</b><small>Não suportado por este fluxo</small></div><span className="pill blocked">Bloqueado</span></div>
    <div className="channel"><div className="channelIcon"><Link2 size={18}/></div><div><b>Buscadores / mídia offline</b><small>Não suportados por este fluxo</small></div><span className="pill blocked">Bloqueado</span></div>
    <div className="hint"><b>Regra de compliance</b><p>Instagram e Facebook exigem OAuth Meta. WhatsApp envia somente com credenciais oficiais e consentimento do destinatário. Telegram, buscadores e mídia offline permanecem bloqueados neste fluxo.</p></div>
   </article></div>
   {active==="Publicações"&&<article className="panel queuePanel"><div className="panelHead"><div><h2>Fila de publicação</h2><p>Todo item exige revisão humana; publicar é uma ação separada e explícita.</p></div><Send size={20}/></div>{queueError&&<p role="status" className="fieldError">{queueError}</p>}{readOnlyDemo?<p className="muted">Fila desativada no demo público somente leitura.</p>:jobs.length===0?<p className="muted">Nenhuma publicação na fila. Configure DATABASE_URL para persistir publicações.</p>:<div className="queueList">{jobs.map(job=><div className="queueItem" key={job.id}><div className="queueMeta"><b>{job.offerName}</b><span>{job.channel==="instagram"?"Instagram":"Página do Facebook"} · {job.status==="needs_review"?"Aguardando revisão":job.status==="pending"?"Aprovada, pronta para publicar":job.status==="published"?"Publicado":job.status}</span></div><p>{job.content}</p>{job.status==="needs_review"&&<button type="button" className="primary" onClick={()=>void approve(job.id)}>Revisar e aprovar</button>}{job.status==="pending"&&<button type="button" className="primary" onClick={()=>void publish(job)}>Aprovar e publicar</button>}</div>)}</div>}</article>}
   <div className="bottomGrid"><article className="panel"><div className="panelHead"><div><h2>Fluxo inteligente</h2><p>Etapas planejadas da automação</p></div><Bot size={20}/></div><div className="steps"><div><i className="done">1</i><span><b>Receber produto e link de afiliado</b><small>Entrada manual inicialmente; integração autorizada depois.</small></span></div><div><i>2</i><span><b>Validar dados e elegibilidade</b><small>Checar preço, link e canal cadastrado.</small></span></div><div><i>3</i><span><b>Gerar texto e criativo</b><small>Conteúdo com identificação de publicidade/afiliado.</small></span></div><div><i>4</i><span><b>Publicar e medir resultados</b><small>Após conectar e aprovar as permissões oficiais.</small></span></div></div></article>
    <article className="panel"><div className="panelHead"><div><h2>Saúde da operação</h2><p>Checklist para colocar no ar</p></div><TrendingUp size={20}/></div><div className="check"><span className="checkIcon ok">✓</span><div><b>Painel inicial criado</b><small>Protótipo local pronto</small></div></div><div className="check"><span className="checkIcon wait">!</span><div><b>Conta Instagram profissional</b><small>Converter para Criador ou Empresa</small></div></div><div className="check"><span className="checkIcon wait">!</span><div><b>Meta Business e permissões</b><small>Vincular Instagram e página</small></div></div><div className="check"><span className="checkIcon wait">!</span><div><b>Fonte oficial de ofertas</b><small>Definir método permitido pelo Mercado Livre</small></div></div></article></div>
   <footer>Mercado Deals AI · MVP 0.1 · Sem publicação automática; confira os termos e permissões oficiais.</footer>
  </section>
  {show&&<div className="modalBackdrop"><form className="modal" onSubmit={add}><div className="panelHead"><div><h2>Adicionar oferta</h2><p>Informe o produto, o link original e os dados necessários para publicação.</p></div><button type="button" className="close" onClick={()=>setShow(false)}>×</button></div><label>Nome do produto<input required value={name} onChange={e=>setName(e.target.value)} placeholder="Ex.: Fone Bluetooth"/></label><label>Link original<input required type="url" value={url} onChange={e=>setUrl(e.target.value)} placeholder="Cole o link original do Mercado Livre"/></label><label>Link de afiliado (opcional)<input type="url" value={affiliateUrl} onChange={e=>setAffiliateUrl(e.target.value)} placeholder="Cole o link oficial de afiliado, se já tiver"/></label><button type="button" className="textButton generateButton" onClick={()=>void generateMercadoLivreLink()}>Gerar link oficial do Mercado Livre</button><label>Imagem pública para Instagram (opcional)<input type="url" value={imageUrl} onChange={e=>setImageUrl(e.target.value)} placeholder="https://cdn.../produto.jpg"/></label><label>Preço atual (R$)<input required type="number" min="0.01" step="0.01" value={price} onChange={e=>setPrice(e.target.value)} placeholder="99,90"/></label>{formError&&<p role="alert" className="fieldError">{formError}</p>}<p className="muted tiny">O Instagram exige uma imagem pública. O Mercado Livre fornece o link pela API oficial depois que suas credenciais forem configuradas.</p><button type="submit" className="primary full">Salvar rascunho</button></form></div>}
  {queueTarget&&<div className="modalBackdrop"><form className="modal" onSubmit={enqueue}><div className="panelHead"><div><h2>Enfileirar publicação</h2><p>{queueTarget.offer.name} · {queueTarget.channel==="instagram"?"Instagram":"Página do Facebook"}</p></div><button type="button" className="close" onClick={()=>setQueueTarget(null)}>×</button></div><label>Conta conectada<select required value={destinationId} onChange={event=>setDestinationId(event.target.value)}><option value="">Selecione uma conta</option>{getDestinations(queueTarget.channel).map(destination=><option key={destination.id} value={destination.id}>{destination.label}</option>)}</select></label><button type="button" className="textButton generateButton" disabled={copyLoading} onClick={()=>void suggestCopy()}>{copyLoading?"Gerando sugestão…":"Gerar sugestão opcional"}</button>{creativeBrief&&<p className="creativeBrief"><b>Ideia visual:</b> {creativeBrief}</p>}<label>Texto para revisão<textarea required maxLength={5000} value={publicationText} onChange={event=>setPublicationText(event.target.value)} placeholder="Escreva ou gere uma sugestão. Revise o texto antes de enfileirar."/></label><label className="approvalCheck"><input type="checkbox" checked={programApproval} onChange={event=>setProgramApproval(event.target.checked)}/> Confirmei que este canal público está cadastrado e aprovado no programa do Mercado Livre.</label><p className="muted tiny">O item ficará aguardando revisão humana. A aprovação não publica; é necessário configurar e autorizar uma integração de envio.</p>{queueError&&<p role="alert" className="fieldError">{queueError}</p>}<button type="submit" className="primary full">Adicionar à fila para revisão</button></form></div>}
  {whatsappTarget&&<div className="modalBackdrop"><form className="modal" onSubmit={sendWhatsApp}><div className="panelHead"><div><h2>Enviar no WhatsApp</h2><p>{whatsappTarget.name}</p></div><button type="button" className="close" onClick={()=>setWhatsappTarget(null)}>×</button></div><label>Número com DDI e DDD<input required pattern="[0-9]{8,15}" value={whatsappPhone} onChange={event=>setWhatsappPhone(event.target.value.replace(/\D/g,""))} placeholder="5511999999999"/></label><label>Mensagem<textarea required maxLength={4096} value={whatsappText} onChange={event=>setWhatsappText(event.target.value)}/></label><label className="approvalCheck"><input type="checkbox" checked={whatsappConsent} onChange={event=>setWhatsappConsent(event.target.checked)} required/> Confirmo que o destinatário autorizou receber esta oferta.</label><p className="muted tiny">A mensagem é enviada pela WhatsApp Cloud API oficial. No fluxo comercial não utilize disparos sem opt-in ou modelos aprovados.</p>{whatsappError&&<p role="alert" className="fieldError">{whatsappError}</p>}<button type="submit" className="primary full" disabled={!channelStatus?.whatsapp}>Enviar agora</button></form></div>}
 </main>
}