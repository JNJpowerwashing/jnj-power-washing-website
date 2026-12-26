"use strict";
const pricing={house:[[1500,300,325,350],[2000,350,375,400],[2501,375,400,425],[3000,400,425,450],[3501,425,450,500]],concrete:{moderate:.15,heavy:.18,min:200},fence:{moderate:1.5,heavy:2.5,min:250}};
function getEstimate(service,amount,condition){amount=Number(amount);if(!Number.isFinite(amount)||amount<=0)return null;if(service==="house"){if(amount>3500)return null;const tier=pricing.house.find(t=>amount<t[0]);return tier[{light:1,moderate:2,heavy:3}[condition]]??null;}if(service==="concrete")return Math.max(200,Math.round(amount*pricing.concrete[condition]));if(service==="fence")return Math.max(250,Math.round(amount*pricing.fence[condition]));return null}
if(typeof module!=="undefined")module.exports={getEstimate};
if(typeof document!=="undefined"){const toggle=document.querySelector(".menu-toggle"),nav=document.querySelector(".nav");if(toggle&&nav){toggle.addEventListener("click",()=>{let open=nav.classList.toggle("open");toggle.setAttribute("aria-expanded",String(open));});nav.querySelectorAll("a").forEach(a=>a.addEventListener("click",()=>{nav.classList.remove("open");toggle.setAttribute("aria-expanded","false");}));}
const form=document.querySelector("#estimator");if(form){const type=form.querySelector("#service"),size=form.querySelector("#size"),condition=form.querySelector("#condition"),amountLabel=form.querySelector("#amount-label"),result=form.querySelector("#estimate-result"),resultAmount=form.querySelector("#result-amount"),resultDetail=form.querySelector("#result-detail"),quoteLink=form.querySelector("#estimate-link");function refresh(){const s=type.value,custom=!["house","concrete","fence"].includes(s);form.querySelector("#measurements").hidden=custom;size.required=!custom;condition.required=!custom;amountLabel.textContent=s==="fence"?"Fence length (linear feet, both sides)":s==="house"?"Home size (square feet)":"Concrete area (square feet)";condition.innerHTML=s==="house"?'<option value="light">Light buildup</option><option value="moderate" selected>Moderate buildup</option><option value="heavy">Heavy buildup</option>':'<option value="moderate">Moderate buildup</option><option value="heavy">Heavy / very dirty</option>';size.placeholder=s==="house"?"e.g. 2000":s==="fence"?"e.g. 150":"e.g. 1400";result.hidden=true;}type.addEventListener("change",refresh);let initial=new URLSearchParams(location.search).get("service");if(initial&&[...type.options].some(o=>o.value===initial))type.value=initial;refresh();form.addEventListener("submit",e=>{e.preventDefault();let value=getEstimate(type.value,size.value,condition.value),text=type.options[type.selectedIndex].text;result.hidden=false;if(value===null){resultAmount.textContent="Custom estimate";resultDetail.textContent="Contact us to discuss your project. Custom homes over 3,500 sq ft and specialty jobs require a tailored quote.";}else{resultAmount.textContent="$"+value.toLocaleString("en-US");resultDetail.textContent="Preliminary estimate only. Final pricing depends on scope, access and site conditions.";}quoteLink.href="/contact-us/?service="+encodeURIComponent(text)+"&estimate="+encodeURIComponent(value===null?"Custom estimate":"$"+value);});}
const contact = document.querySelector("#contact-form");
if (contact) {
  const params = new URLSearchParams(location.search);
  const service = contact.querySelector("#contact-service");
  const details = contact.querySelector("#details");
  const found = [...service.options].find(option => option.text === params.get("service"));
  if (found) service.value = found.value;
  if (params.get("estimate")) details.value = "Online estimate: " + params.get("estimate");
  if (params.get("project")) {
    service.value = "Other / multiple services";
    details.value = params.get("project").slice(0, 4000);
  }

  const button = contact.querySelector('button[type="submit"]');
  const status = contact.querySelector("#mail-status");
  let pending = false;
  let accepted = false;
  const show = text => {
    status.textContent = text;
    status.hidden = false;
  };
  contact.addEventListener("input", () => {
    if (pending) return;
    status.hidden = true;
    accepted = false;
    button.disabled = false;
    button.textContent = "Request Free Estimate";
  });
  contact.addEventListener("submit", async event => {
    event.preventDefault();
    if (pending || accepted) return;
    const data = Object.fromEntries(new FormData(contact));
    pending = true;
    for (const input of contact.elements) input.disabled = true;
    button.textContent = "Sending…";
    status.hidden = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch("/api/estimate", {
        method: "POST", headers: {"Content-Type": "application/json"},
        body: JSON.stringify(data), signal: controller.signal, redirect: "error"
      });
      if (response.ok && (await response.json()).accepted === true) {
        accepted = true;
        show("Thank you! Your estimate request was accepted for sending. We’ll follow up soon.");
      } else if (response.status === 429) {
        show("Too many attempts. Please wait a minute before trying again.");
      } else if ([400, 413, 422].includes(response.status)) {
        show("Check your information, including a 10–15 digit phone number and valid email address.");
      } else {
        throw new Error("Unconfirmed");
      }
    } catch {
      show("We couldn’t confirm your request. Please try again or call us directly.");
    } finally {
      clearTimeout(timeout);
      pending = false;
      for (const input of contact.elements) input.disabled = false;
      button.disabled = accepted;
      button.textContent = accepted ? "Request Submitted" : "Request Free Estimate";
    }
  });
  button.disabled = false;
}
}
