// One print entry point for recipe cards, table menus, and shopping lists.
// No PDF data is uploaded; the browser's own print dialog performs export.
type PrintKind = 'recipe' | 'menu' | 'shop' | 'published';
type Trigger = { element: HTMLElement; kind: PrintKind; title: string };
const FORMAT_KEY = 'conway-print-format';
let configured = false;
let active: PrintKind | undefined;
let openedTips: HTMLDetailsElement[] = [];
let replaced: { original: HTMLElement; printed: HTMLElement }[] = [];
let shoppingPrint: HTMLElement | undefined;
let ingredientLeads: HTMLElement[] = [];
let suppressedLeads: HTMLElement[] = [];
function plainPrintElement(original: HTMLElement, tag: 'span' | 'h1' | 'h2') {
  const printed = document.createElement(tag);
  printed.className = original.className;
  if (original.id) printed.id = original.id;
  printed.textContent = original.textContent;
  original.replaceWith(printed);
  replaced.push({original,printed});
}
// Keep each large-print ingredient heading with its first ingredient, even
// when browser fragmentation ignores break-after across nested list wrappers.
function prepareIngredientLeads() {
  if(ingredientLeads.length) return;
  const section=document.querySelector<HTMLElement>('.recipe .sec-ingredients');
  const overall=section?.querySelector<HTMLElement>(':scope > h2, :scope > .ingredients-heading > h2');
  if(!section||!overall)return;
  const groups=[...section.querySelectorAll<HTMLElement>(':scope > .ingredient-groups > div')];
  const clone=(element:HTMLElement) => {
    const copy=element.cloneNode(true) as HTMLElement;
    copy.removeAttribute('id');
    copy.querySelectorAll('[id]').forEach(child=>child.removeAttribute('id'));
    element.classList.add('print-lead-suppressed');suppressedLeads.push(element);
    return copy;
  };
  groups.forEach((group,index)=>{
    const heading=group.querySelector<HTMLElement>(':scope > h3');
    const list=group.querySelector<HTMLUListElement>(':scope > ul');
    const first=list?.querySelector<HTMLElement>(':scope > li');
    if(!list||!first||(!heading&&index!==0))return;
    const lead=document.createElement('div');lead.className='print-ingredient-lead';
    if(index===0 && !overall.closest('.ingredients-heading')) lead.append(clone(overall));
    if(heading) lead.append(clone(heading));
    const one=list.cloneNode(false) as HTMLUListElement;one.removeAttribute('id');one.append(clone(first));lead.append(one);
    group.prepend(lead);ingredientLeads.push(lead);
  });
}
// A browser can mark dynamic checkbox labels as forms or omit a hidden tab's
// contents from tagged PDFs. Build a semantic document from the exact live list.
function prepareShoppingPrint() {
  if (shoppingPrint) return;
  const shop=document.getElementById('shop');
  if (!shop || shop.getAttribute('aria-busy')==='true') return;
  const article=document.createElement('article');
  article.className='wrap shopping print-shopping-document';
  article.setAttribute('aria-label','Shopping list');
  const header=document.createElement('header'); header.className='shop-head';
  const heading=document.createElement('h1');heading.textContent='Shopping list';header.append(heading);
  const title=document.getElementById('menu-card-title')?.textContent?.trim();
  if(title) { const context=document.createElement('p');context.textContent=title;header.append(context); }
  article.append(header);
  const items=document.createElement('div');items.className='print-shopping-items';article.append(items);
  for(const child of shop.children) {
    if(child.matches('h2,h3')) {
      const section=document.createElement('h2');section.textContent=child.textContent;items.append(section);
    } else if(child.matches('ul')) {
      const list=document.createElement('ul');list.className=child.className;list.setAttribute('role','list');
      for(const row of child.querySelectorAll(':scope > li')) {
        const li=document.createElement('li');
        const line=document.createElement('div');line.className='print-shopping-row';
        const box=document.createElement('span');box.className='print-shopping-box';
        const checked=!!row.querySelector<HTMLInputElement>('input[type=checkbox]')?.checked;
        box.textContent=checked?'☑︎':'☐︎';box.setAttribute('aria-label',checked?'Checked':'Not checked');
        const content=row.querySelector('label > span')?.cloneNode(true) as HTMLElement | undefined;
        if(content) {
          if(checked) content.classList.add('print-shopping-checked');
          line.append(box,content);
        } else {
          const text=document.createElement('span');text.textContent=row.textContent;line.append(box,text);
        }
        li.append(line);list.append(li);
      }
      items.append(list);
    }
  }
  if(!items.children.length) { const text=document.createElement('p');text.textContent=shop.textContent?.trim()||'No ingredients yet.';items.append(text); }
  document.querySelector('main')?.append(article);
  shoppingPrint=article;document.body.classList.add('has-print-shopping');
}
const classes = ['include-photo','include-notes','include-nutrition','exclude-tips','print-decorative'];
function remembered() { try { return sessionStorage.getItem(FORMAT_KEY) === 'large' ? 'large' : 'standard'; } catch { return 'standard'; } }
function cleanup() {
  for (const tip of openedTips) tip.open=false;
  openedTips=[];
  for(const {original,printed} of replaced) if(printed.isConnected) printed.replaceWith(original);
  replaced=[];
  shoppingPrint?.remove(); shoppingPrint=undefined; document.body.classList.remove('has-print-shopping');
  ingredientLeads.forEach(lead=>lead.remove());ingredientLeads=[];
  suppressedLeads.forEach(element=>element.classList.remove('print-lead-suppressed'));suppressedLeads=[];
  delete document.body.dataset.print;
  delete document.body.dataset.printFormat;
  document.body.classList.remove(...classes);
  active=undefined;
}
function setupEvents() {
  if (configured) return;
  configured=true;
  window.addEventListener('beforeprint', () => {
    if (!document.body.dataset.printFormat) document.body.dataset.printFormat=remembered();
    // Printed controls must be meaningful document text, not interactive button tags.
    // These substitutions also give each printout an H1 and sequential section headings.
    for (const quantity of document.querySelectorAll<HTMLElement>('.recipe button.measure-quantity')) plainPrintElement(quantity,'span');
    for (const title of document.querySelectorAll<HTMLElement>('.recipe #recipe .allergy-notice h3')) plainPrintElement(title,'h2');
    if(document.body.dataset.printFormat==='large') prepareIngredientLeads();
    const kind = active ?? (document.querySelector('.bench[data-view=shop]') ? 'shop' : 'menu');
    if(kind==='shop') {
      prepareShoppingPrint();
    } else {
      const title=document.querySelector<HTMLElement>('#menu-card-title');
      if(title?.tagName==='H2') plainPrintElement(title,'h1');
      for (const course of document.querySelectorAll<HTMLElement>('.menu-card section h3')) plainPrintElement(course,'h2');
    }
    // Closed <details> can be suppressed by the browser regardless of CSS.
    // Open cooking explanations for printing only and restore after preview.
    if (active === 'recipe' || (!active && document.querySelector('.recipe'))) {
      if (!active) document.body.classList.add('exclude-tips');
      const tips = document.body.classList.contains('exclude-tips') ? '.recipe details.why[data-print-essential]:not([open])' : '.recipe details.why:not([open])';
      for (const tip of document.querySelectorAll<HTMLDetailsElement>(tips)) {
        tip.open=true; openedTips.push(tip);
      }
    }
  });
  window.addEventListener('afterprint',cleanup);
}
export function bindPrintOptions(dialog: HTMLDialogElement, triggers: Trigger[]) {
  setupEvents();
  let selected: Trigger | undefined;
  const format=dialog.querySelector<HTMLSelectElement>('select[name=format]')!;
  const checked=(name:string)=>!!dialog.querySelector<HTMLInputElement>(`input[name=${name}]`)?.checked;
  for (const trigger of triggers) {
    trigger.element.addEventListener('click',() => {
      selected=trigger; dialog.returnValue='';
      format.value=remembered();
      dialog.querySelector<HTMLElement>('[data-print-title]')!.textContent=trigger.title;
      const decoration=dialog.querySelector<HTMLElement>('[data-print-decorative]');
      if(decoration) decoration.hidden=trigger.kind!=='menu' && trigger.kind!=='published';
      dialog.showModal();
    });
  }
  dialog.addEventListener('close', () => {
    if(dialog.returnValue!=='print'||!selected)return;
    cleanup();
    active=selected.kind;
    document.body.dataset.print=active;
    document.body.dataset.printFormat=format.value==='large'?'large':'standard';
    try { sessionStorage.setItem(FORMAT_KEY,document.body.dataset.printFormat); } catch { /* current print only */ }
    for(const name of ['photo','notes','nutrition']) document.body.classList.toggle('include-'+name,checked(name));
    document.body.classList.toggle('exclude-tips', !!dialog.querySelector('[name=tips]') && !checked('tips'));
    document.body.classList.toggle('print-decorative',(active==='menu'||active==='published')&&format.value!=='large'&&checked('decorative'));
    window.print();
  });
}
