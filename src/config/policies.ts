import { shop } from "./shop";

export interface PolicyPage {
  slug: "privacy" | "terms" | "shipping" | "returns";
  title: string;
  summary: string;
  sections: { heading: string; body: string[] }[];
}

/** Template policies. Have them reviewed before launch (see DECISIONS.md). */
export const policyPages: PolicyPage[] = [
  {
    slug: "shipping",
    title: "Shipping & Delivery",
    summary: `How and when we deliver across ${shop.city}.`,
    sections: [
      { heading: "Where we deliver", body: [`We deliver to serviceable pincodes in and around ${shop.city}. Enter your pincode on any product page to see the delivery date before you buy.`] },
      { heading: "Delivery times", body: ["Small items usually arrive in 1 to 2 days. Large appliances and furniture usually arrive in 2 to 4 days and are delivered by our own team.", "You choose a delivery slot at checkout. We call before we arrive."] },
      { heading: "Charges", body: ["Delivery is free within our service area. Any charge for your pincode is shown on the product page and at checkout before you pay. There are no hidden fees."] },
      { heading: "Installation", body: ["Standard installation is free for TVs, ACs, washing machines, chimneys and water purifiers. Extra materials (for example extra AC copper pipe) are charged at printed rates, shown to you before work starts."] },
      { heading: "Store pickup", body: ["Items marked as in stock at a store can be picked up the same day. Bring your order number and a photo ID."] },
    ],
  },
  {
    slug: "returns",
    title: "Returns & Refunds",
    summary: "What you can return, and how refunds work.",
    sections: [
      { heading: "Return window", body: ["You can request a return within 7 days of delivery for items that are damaged, defective or not as described.", "Furniture and large appliances are inspected at your home before pickup."] },
      { heading: "How to return", body: ["Go to My Orders, choose the item and select Request return. We will confirm a pickup slot."] },
      { heading: "Refunds", body: ["Online payments are refunded to the original payment method within 5 to 7 working days of pickup. Cash on delivery orders are refunded by bank transfer (UPI or NEFT)."] },
      { heading: "Not returnable", body: ["Installed items with physical damage caused after delivery, and products with missing accessories or serial numbers, cannot be returned. Manufacturer warranty still applies."] },
    ],
  },
  {
    slug: "privacy",
    title: "Privacy Policy",
    summary: "What we collect and why.",
    sections: [
      { heading: "What we collect", body: ["Your name, email, phone number and delivery addresses, your orders, and basic technical data needed to run the site securely."] },
      { heading: "Why", body: ["To deliver and install your orders, provide warranty and service, prevent fraud, and meet tax and legal obligations."] },
      { heading: "Payments", body: ["Card, UPI and net banking payments are processed by Razorpay. We never see or store your card details."] },
      { heading: "Sharing", body: ["We share only what is needed with delivery partners, payment providers and brand service centres. We do not sell your data."] },
      { heading: "Your choices", body: [`You can view and update your details in your account, or ask us to delete your account by writing to ${shop.email}. We keep invoices for as long as tax law requires.`] },
    ],
  },
  {
    slug: "terms",
    title: "Terms of Use",
    summary: "The rules for using this site and buying from us.",
    sections: [
      { heading: "Prices", body: ["All prices are in Indian rupees and include GST. The price you pay is the price shown at checkout. We do not show inflated MRPs or fake countdowns."] },
      { heading: "Orders", body: ["An order is confirmed when you receive an order confirmation. We may cancel an order if an item is out of stock or the price was shown in error; you will get a full refund."] },
      { heading: "Warranty", body: ["Products carry the manufacturer warranty shown on the product page. Your invoice is your warranty proof and is always available in your account."] },
      { heading: "Governing law", body: [`These terms are governed by the laws of India. Courts in ${shop.city} have jurisdiction.`] },
    ],
  },
];

export function getPolicy(slug: string) {
  return policyPages.find((p) => p.slug === slug);
}
