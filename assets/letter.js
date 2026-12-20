/* Reimbursement request letter, built in the browser from the form. Nothing is sent anywhere. */
"use strict";
(function () {
  const form = document.getElementById("letter-form"), out = document.getElementById("letter-out");
  const dataEl = document.getElementById("program");
  if (!form || !out || !dataEl) return;
  const p = JSON.parse(dataEl.textContent);
  const v = name => (form.elements[name].value || "").trim();
  const blank = label => "[" + label + "]";
  const money = s => { const x = Number(String(s).replace(/[$,]/g, "")); return s && !isNaN(x) ? "$" + x.toFixed(2) : blank("amount"); };
  function letter() {
    const today = new Date().toLocaleDateString(undefined, {year: "numeric", month: "long", day: "numeric"});
    const docs = ["the repair order or invoice", "proof of payment", "proof of ownership (registration)"];
    (p.docs || []).forEach(d => { if (!docs.some(x => x.toLowerCase().includes(d.toLowerCase()))) docs.push(d); });
    const ids = (p.nhtsa_ids || []).join(", ");
    return [
      v("name") || blank("your name"), v("addr") || blank("your address"), v("contact") || blank("phone or email"), "", today, "",
      p.address || blank(p.make + " customer relations address (see the bulletin or the maker's website)"), "",
      "Re: Reimbursement request under " + p.make + " program " + p.campaign + (p.title ? " (" + p.title + ")" : ""), "",
      "To whom it may concern,", "",
      "I own a " + (v("vehicle") || blank("year and model")) + ", VIN " + (v("vin").toUpperCase() || blank("VIN")) + ". " + p.make +
        " has extended warranty coverage" + (p.covered ? " for the " + p.covered.replace(/\.$/, "").replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase()) : "") + " under program " + p.campaign +
        (ids ? " (NHTSA manufacturer communication " + ids + ")" : "") + ".", "",
      "On " + (v("date") || blank("repair date")) + ", at " + (v("miles") || blank("mileage")) + " miles, I paid " + money(v("amount")) +
        " to " + (v("shop") || blank("repair shop")) + " for " + (v("work") || blank("the repair")) +
        ". This repair is covered by the program, and I ask to be reimbursed " + money(v("amount")) + ".", "",
      "Enclosed are copies of " + docs.slice(0, -1).join(", ") + " and " + docs[docs.length - 1] + ".", "",
      "Please send the reimbursement to the address above, or contact me if you need anything else.", "",
      "Sincerely,", "", v("name") || blank("your name")
    ].join("\n");
  }
  // details carried over from the receipt checker in the address's #fragment (never sent to a server)
  const hash = location.hash.split("?")[1];
  if (hash) {
    new URLSearchParams(hash).forEach((val, key) => { const el = form.elements[key]; if (el && !el.value && val.length < 200) el.value = val; });
    const sec = document.getElementById("letter");
    if (sec) setTimeout(() => sec.scrollIntoView(), 0);
  }
  const update = () => { out.value = letter(); };
  form.addEventListener("input", update);
  update();
  document.getElementById("letter-copy").onclick = async () => {
    try { await navigator.clipboard.writeText(out.value); } catch (e) { out.select(); document.execCommand("copy"); }
  };
  document.getElementById("letter-print").onclick = () => window.print();
  document.getElementById("letter-save").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([out.value], {type: "text/plain"}));
    a.download = "reimbursement-request-" + p.campaign.replace(/[^A-Za-z0-9]+/g, "-") + ".txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
})();
