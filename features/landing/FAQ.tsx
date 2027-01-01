const questions = [
  [
    "What is REVOLTA?",
    "A marketplace where companies find, list and reuse industrial surplus materials.",
  ],
  [
    "Who can use REVOLTA?",
    "Anyone can browse. Register your company to publish listings and message other companies.",
  ],
  [
    "How can I list surplus industrial materials?",
    "Complete your company profile, select List Material, add specifications and a pickup location, then publish.",
  ],
  [
    "How can I find and contact companies?",
    "Find a listing in Marketplace or Explore. Open it and choose Contact Seller to start an inquiry.",
  ],
  [
    "How can I arrange material pickup?",
    "Use Messages to agree on the pickup address, timing, loading and transport with the seller.",
  ],
  [
    "How can I view a company's location on Google Maps?",
    "Open the company profile and choose View on Google Maps under headquarters. The public location may be approximate.",
  ],
];

export default function FAQ() {
  return (
    <section id="faq" className="spread">
      <h2>Frequently asked questions</h2>
      <div>
        {questions.map(([question, answer]) => (
          <details key={question} name="faq">
            <summary>{question}</summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
