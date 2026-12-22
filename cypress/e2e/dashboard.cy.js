it("filters the fleet and opens sensor details", () => {
  cy.visit("/?demo");
  cy.get(".grid button").should("have.length", 50);
  cy.get("input").type("CNC-001");
  cy.get(".grid button").should("have.length", 1).click();
  cy.get("h2").should("contain", "CNC-001");
  cy.get("select").select("temperature");
  cy.get(".track").should("have.length", 3);
});
