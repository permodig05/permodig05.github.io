const withdrawalForm = document.querySelector("#withdrawal-form");
const receivedAtField = document.querySelector("#withdrawal-received-at");

if (withdrawalForm && receivedAtField) {
  withdrawalForm.addEventListener("submit", () => {
    // Tid för mottagningsbeviset
    receivedAtField.value = new Intl.DateTimeFormat("sv-SE", {
      dateStyle: "long",
      timeStyle: "short",
      timeZone: "Europe/Stockholm"
    }).format(new Date());
  });
}
