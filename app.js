const TELEGRAM_USERNAME = '' // Ник заведения без @. Пусто — выбор чата в Telegram.
﻿const el = id => document.getElementById(id)
const money = n => n.toLocaleString('ru-RU')+' ₽'
const dishes = menu.flatMap(group=>group.dishes)
const historyKey = 'sochi-grill.last.v3'
const basketKey='sochi-grill.cart.v3'
function readCart(key){
  try{
    const rows=JSON.parse(localStorage.getItem(key))
    if(!Array.isArray(rows)||rows.length>10000)return []
    const valid=rows.every(({id,qty,choices})=>{
      if(!Number.isInteger(id)||!dishes[id]||!Number.isSafeInteger(qty)||qty<1||qty>1000000||!Array.isArray(choices))return false
      if(id>=menu[0].dishes.length)return choices.length===0
      return choices.length>=2 && choices.length<=optionsMenu[2].length+1 && choices.every((pair,k)=>{
        if(!Array.isArray(pair)||pair.length!==2)return false
        const [g,i]=pair
        return g===Math.min(k,2)&&Number.isInteger(i)&&i>0&&i<optionsMenu[g].length&&(k<3||i>choices[k-1][1])
      })
    })
    return valid?rows:[]
  }catch{return []}
}
function persist(key){
  try{localStorage.setItem(key,JSON.stringify(basket))}catch{}
}
let basket=readCart(basketKey), selected
const groups=[{title:'Все',dishes},...menu]
function catalog(index){
  el('tabs').innerHTML=groups.map(({title},i)=>'<button data-tab="'+i+'" aria-pressed="'+(i===index)+'">'+title+'</button>').join('')
  el('cards').innerHTML=groups[index].dishes.map(d=>{
    const [name,desc,price,weight,badge,pic]=d
    return '<article><b class="badge">'+badge+'</b><div class="food pic'+pic+'"></div><h3>'+name+'</h3><p>'+desc+'</p><small>'+weight+' г</small><div class="row">'+money(price)+'<button class="buy" data-food="'+dishes.indexOf(d)+'">'+(!menu[0].dishes.includes(d)?'＋ Добавить':'Выбрать')+'</button></div></article>'
  }).join('')
}
function describe(line){
  const [name,,base]=dishes[line.id]
  let price=base
  const details=line.choices.map(([g,i])=>{
    const [choice,extra]=optionsMenu[g][i]
    price+=extra
    return g===1?choice+' лаваш':choice
  }).join(', ')
  return {name,details,price,subtotal:price*line.qty}
}
function update(){
  persist(basketKey)
  let total=0,count=0
  el('items').innerHTML=basket.map((line,i)=>{
    const {name,details,subtotal}=describe(line)
    count+=line.qty
    total+=subtotal
    return '<section class="line"><strong>'+name+'</strong><small>'+details+'</small><div class="row">'+money(subtotal)+'<div class="step"><button aria-label="Убрать одну" data-line="'+i+'" data-step="-1">−</button>'+line.qty+'<button aria-label="Добавить одну" data-line="'+i+'" data-step="1">+</button></div></div></section>'
  }).join('')||'<p>Корзина пуста. Добавьте блюда из меню, чтобы оформить заказ.</p>'
  el('count').textContent=count
  el('float').hidden=el('checkout').hidden=!count
  el('sum').textContent=el('total').textContent=money(total)
  el('result').hidden=true
}
function addLine(id,choices=[]){
  const existing=basket.find(x=>x.id===id && JSON.stringify(x.choices)===JSON.stringify(choices))
  if(existing)existing.qty++
  else basket.push({id,choices,qty:1})
  update()
  el('float').animate([{transform:'scale(.94)'},{transform:'scale(1)'}],220)
}
function choices(){
  return Array.from(el('variants').querySelectorAll(':checked'),input=>input.value.split('-').map(Number))
}
function quote(){
  el('add').textContent='В корзину · '+money(describe({id:selected,choices:choices(),qty:1}).price)
}
function customize(id){
  selected=id
  el('dish').textContent=dishes[id][0]
  el('variants').innerHTML=optionsMenu.map(([title,...values],g)=>
    '<fieldset><legend>'+title+'</legend>'+values.map(([name,extra],j)=>
      '<label><input type="'+(g===2?'checkbox':'radio')+'" name="group'+g+'" value="'+g+'-'+(j+1)+'" '+(g!==2&&!j?'checked':'')+'>'+name+(extra?'<span>+'+money(extra)+'</span>':'')+'</label>'
    ).join('')+'</fieldset>'
  ).join('')
  quote()
  el('custom').showModal()
}
el('settings').onchange=quote
el('settings').onsubmit=e=>{
  e.preventDefault()
  addLine(selected,choices())
  el('custom').close()
}
document.addEventListener('click',e=>{
  const btn=e.target.closest('button')
  if(!btn)return
  const {tab,food,line,step,close}=btn.dataset
  if(close!==undefined)btn.closest('dialog').close()
  if(tab!==undefined){
    catalog(+tab)
    el('tabs').children[tab].focus({preventScroll:true})
  }
  if(food!==undefined){
    if(+food<menu[0].dishes.length)customize(+food)
    else addLine(+food)
  }
  if(step){
    basket[line].qty+=Number(step)
    if(!basket[line].qty)basket.splice(+line,1)
    update()
  }
})
el('basket').onclick=el('float').onclick=()=>el('cart').showModal()
el('checkout').oninput=()=>{
  const delivery=el('delivery').checked
  el('destination').hidden=el('fee').hidden=!delivery
  el('address').required=delivery
  el('address').disabled=!delivery
  el('result').hidden=true
}
﻿const nick=TELEGRAM_USERNAME.trim().replace(/^@/,'')
el('recipient').textContent=nick?'Telegram · @'+nick:'Выберите чат заведения в Telegram.'
function feedback(text,preview=false){
  el('result').hidden=false
  el('status').textContent=text
  el('message').hidden=!preview
  el('status').scrollIntoView({block:'nearest'})
}
el('checkout').onsubmit=async e=>{
  e.preventDefault()
  if(!basket.length)return
  const name=el('customer').value.trim(),address=el('address').value.trim()
  const delivery=el('delivery').checked
  if(!name||delivery&&!address){
    const input=el(!name?'customer':'address')
    input.focus()
    input.setCustomValidity(!name?'Укажите имя':'Укажите адрес доставки')
    input.reportValidity()
    input.setCustomValidity('')
    return
  }
  const lines=basket.map((line,i)=>{
    const {name,details,price,subtotal}=describe(line)
    return (i+1)+'. '+name+(details?' ('+details+')':'')+'\n'+line.qty+' × '+money(price)+' = '+money(subtotal)
  })
  const text=['Шаурма на Углу · Сочи','Имя: '+name,delivery?'Доставка · Сочи, '+address:'Самовывоз · ул. Навагинская, 9','',...lines,'','Итого за блюда: '+el('total').textContent,'Комментарий: '+(el('comment').value.trim()||'—')].join('\n')
  el('message').value=text
  persist(historyKey)
  if(e.submitter===el('copy')){
    try{
      await navigator.clipboard.writeText(text)
      feedback('Заказ скопирован.')
    }catch{
      feedback('Скопируйте выделенный текст вручную.',true)
      el('message').select()
      try{if(document.execCommand('copy'))feedback('Заказ скопирован.')}catch{}
    }
    return
  }
  const url='https://t.me/'+(nick?encodeURIComponent(nick)+'?text=':'share/url?url='+encodeURIComponent(document.querySelector('#contacts a').href)+'&text=')+encodeURIComponent(text.toWellFormed?text.toWellFormed():text)
  window.open(url,'_blank','noopener,noreferrer')
  feedback('Нажмите "Отправить" в Telegram',true)
}

el('repeat').onclick=()=>{
  const last=readCart(historyKey)
  if(!last.length){
    el('note').textContent='В этом браузере пока нет сохранённого заказа'
    el('restore').hidden=true
    el('notice').showModal()
    return
  }
  function restore(){
    el('notice').close()
    basket=last
    update()
    el('cart').showModal()
  }
  if(!basket.length)return restore()
  el('note').textContent='Заменить текущую корзину прошлым заказом?'
  el('restore').hidden=false
  el('restore').onclick=restore
  el('notice').showModal()
}
catalog(0)
update()

