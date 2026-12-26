"use strict";
const projectRates = typeof module !== "undefined" ? require("./estimate.js").getEstimate : getEstimate;
const projectLabels = {house:"House washing",concrete:"Driveway & concrete",fence:"Fence cleaning",deck:"Deck cleaning"};
function calculateProject(items) {
  let subtotal=0, custom=0, incomplete=0;
  const lines=items.map(item=>{
    const key=item.service, label=projectLabels[key]||key;
    if(!["house","concrete","fence"].includes(key)){custom++;return {label,key,status:"custom",value:null};}
    const amount=Number(item.amount);
    if(!Number.isInteger(amount)||amount<=0||amount>1000000){incomplete++;return {label,key,status:"incomplete",value:null};}
    if(!["light","moderate","heavy"].includes(item.condition)|| (key!=="house"&&item.condition==="light")){incomplete++;return {label,key,status:"incomplete",value:null};}
    const value=projectRates(key,amount,item.condition);
    if(value===null||!Number.isFinite(value)){custom++;return {label,key,status:"custom",value:null,amount,condition:item.condition};}
    subtotal+=value;
    return {label,key,status:"priced",value,amount,condition:item.condition};
  });
  return {lines,subtotal,custom,incomplete};
}
if(typeof module!=="undefined")module.exports={calculateProject};
if(typeof document!=="undefined"){
  const money=n=>"$"+n.toLocaleString("en-US");
  document.querySelectorAll("[data-comparison-studio]").forEach(studio=>{
    const tabs=[...studio.querySelectorAll("[data-compare-tab]")];
    const select=key=>{
      tabs.forEach(tab=>tab.setAttribute("aria-pressed",String(tab.dataset.compareTab===key)));
      studio.querySelectorAll("[data-compare-panel]").forEach(panel=>panel.hidden=panel.dataset.comparePanel!==key);
    };
    tabs.forEach(tab=>tab.addEventListener("click",()=>select(tab.dataset.compareTab)));
    select("fence");
  });
  document.querySelectorAll("[data-project-builder]").forEach(builder=>{
    const rows=[...builder.querySelectorAll("[data-builder-item]")], list=builder.querySelector("[data-builder-lines]"), total=builder.querySelector("[data-builder-total]"), note=builder.querySelector("[data-builder-note]"), request=builder.querySelector("[data-builder-request]");
    function update(){
      const items=[];
      for(const row of rows){
        const selected=row.querySelector("[data-choose]").checked;
        const measure=row.querySelector("[data-measure]");
        row.classList.toggle("selected",selected);
        if(measure){measure.hidden=!selected;measure.querySelectorAll("input,select").forEach(i=>{i.disabled=!selected;});}
        if(selected){items.push({service:row.dataset.builderItem, amount:row.querySelector("input[type=number]")?.value,condition:row.querySelector("select")?.value});}
      }
      const result=calculateProject(items);
      list.replaceChildren();
      result.lines.forEach(line=>{
        const li=document.createElement("li"), label=document.createElement("span"), price=document.createElement("strong");
        label.textContent=line.label;
        price.textContent=line.status==="priced"?money(line.value):line.status==="custom"?"Custom quote":"Add size";
        li.append(label,price);list.append(li);
      });
      total.textContent=result.subtotal?money(result.subtotal)+(result.custom||result.incomplete?" +":""):result.lines.length&&result.custom&&!result.incomplete?"Custom quote":"$0";
      note.textContent=!items.length?"Select a service to begin.":result.incomplete?"Add the approximate size for each selected service.":result.custom?"Custom services are not included in the displayed subtotal.":"Estimated total for your selected services.";
      const details=result.lines.map(line=>line.label+(line.amount?" — "+line.amount.toLocaleString("en-US")+(line.key==="fence"?" linear ft":" sq ft")+", "+line.condition:"")+": "+(line.status==="priced"?money(line.value):line.status==="custom"?"Custom quote":"Size to be confirmed"));
      const summary=["My cleaning project:",...details,"Preliminary priced subtotal: "+money(result.subtotal)+(result.custom||result.incomplete?" (incomplete; additional pricing needed)":"")].join("\n");
      request.href=items.length?"/contact-us/?project="+encodeURIComponent(summary):"/contact-us/";
    }
    builder.addEventListener("input",update);
    builder.addEventListener("change",update);
    update();
  });
}
