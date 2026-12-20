const offers = [
  { name: "Fone Bluetooth sem fio", category: "Eletrônicos", price: 89.90, commission: 8.50, status: "Pronta" },
  { name: "Luminária LED de mesa", category: "Casa", price: 54.90, commission: 6.20, status: "Rascunho" },
  { name: "Mouse gamer RGB", category: "Informática", price: 69.90, commission: 5.10, status: "Pausada" }
];

const money = value => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function renderOffers() {
  document.querySelector("#offers-body").innerHTML = offers.map(offer => `
    <tr>
      <td><strong>${offer.name}</strong><small>${offer.category}</small></td>
      <td>${money(offer.price)}</td>
      <td>${money(offer.commission)}</td>
      <td><span class="pill ${offer.status.toLowerCase()}">${offer.status}</span></td>
    </tr>
  `).join("");
  document.querySelector("#offer-count").textContent = String(offers.length);
}

renderOffers();

document.querySelectorAll(".nav-item").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".nav-item").forEach(item => item.classList.remove("active"));
    button.classList.add("active");
    document.querySelector("#page-title").textContent = button.dataset.section;
  });
});
