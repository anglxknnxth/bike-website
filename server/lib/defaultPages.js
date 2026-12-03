// Starter content for the info pages. Store owners should review and edit these
// in Admin > Pages; they are a template, not legal advice.
// Formatting: blank line between paragraphs, "## " for headings, "- " for bullet points.

export function defaultPages(store = 'our store', contact = {}) {
  const email = contact.email || 'our email';
  const phone = contact.phone || 'our phone number';
  const now = new Date().toISOString();
  const page = (slug, title, body, order) => ({ slug, title, body, showInFooter: true, order, published: true, createdAt: now, updatedAt: now });
  return [
    page('faq', 'Frequently asked questions', `## Orders

- How do I place an order? Add items to your bag, log in or create an account, then check out. You will pay securely on the next page.
- Can I change or cancel my order? Message us as soon as possible at ${email}. We can change or cancel orders that have not shipped yet.
- How do I track my order? Log in and open My account, or use the Track order page with your order number and email.

## Bikes and sizing

- Which frame size do I need? Each bike lists its available sizes. If you are between sizes, contact us with your height and inseam and we will help you choose.
- Do bikes arrive assembled? Bikes are built and tuned by our mechanics, then partly packed for shipping. You only need to attach the handlebar, pedals and front wheel. Simple instructions are included.

## Payment

- What payment methods do you accept? Credit and debit cards through our secure payment page.
- Is my card information safe? Card details are handled by our payment provider and never stored on our servers.`, 1),
    page('shipping', 'Shipping', `We ship nationwide across the Philippines.

## Delivery times

- Metro Manila: 2 to 4 business days
- Luzon: 3 to 7 business days
- Visayas and Mindanao: 5 to 10 business days

Bulky items like bikes may take a little longer for remote areas. You will get your courier and tracking number once your order ships.

## Shipping fees

The shipping fee is shown at checkout before you pay. Orders above the free shipping threshold ship for free.

## Store pickup

You may also pick up your order at our shop. Choose pickup in the order notes and we will message you when it is ready.`, 2),
    page('returns-warranty', 'Returns and warranty', `## Returns

If your item arrives damaged, defective or wrong, contact us within 7 days of delivery at ${email} or ${phone} with your order number and photos. We will arrange a repair, replacement or refund.

Items must be unused and in their original packaging for change-of-mind returns. Used bikes, worn helmets and opened consumables cannot be returned for hygiene and safety reasons.

## Warranty

- Frames: 1 year against manufacturing defects
- Parts and components: 6 months against manufacturing defects
- Free first tune-up within 30 days of purchase at our shop

Warranty does not cover crash damage, normal wear (tires, brake pads, chains), or damage from improper assembly or modification.

## Refunds

Approved refunds go back to your original payment method. Card refunds usually appear within 5 to 10 banking days.`, 3),
    page('terms', 'Terms and conditions', `These terms apply to all purchases from ${store}. By placing an order, you agree to them.

## Orders and pricing

All prices are in Philippine pesos. We may cancel an order if an item is out of stock or was listed at a wrong price; you will receive a full refund if you were charged.

## Accounts

You are responsible for keeping your login details safe. We may disable accounts used for fraud or abuse.

## Liability

Ride safely and wear a helmet. We are not liable for injuries caused by improper use, poor maintenance, or modifications not made by our shop.

## Contact

Questions about these terms? Email ${email}.`, 4),
    page('privacy', 'Privacy policy', `${store} respects your privacy and follows the Data Privacy Act of 2012 (Republic Act No. 10173).

## What we collect

- Your name, email address, mobile number and delivery address
- Your order history
- Your newsletter subscription, if you sign up

We do not store your card details. Payments are processed by our payment provider.

## How we use it

- To process, deliver and support your orders
- To contact you about your orders
- To send newsletters, only if you subscribed (you can unsubscribe any time)

## Who we share it with

Only with couriers and our payment provider, and only what they need to deliver and process your order. We never sell your data.

## Your rights

You may ask to see, correct or delete your personal data. Email ${email} and we will respond within a reasonable time.

## Keeping your data

We keep order records as long as required for accounting and tax purposes, then delete them.`, 5),
  ];
}
