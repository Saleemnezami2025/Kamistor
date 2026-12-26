import React, { useState, useEffect } from "react";
import AddressFields, { addressComplete } from "@/components/AddressFields";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { payments, customOrders as customOrdersApi } from "@/api/apiClient";
import { ConsultationButton } from "../components/Consultation";
import { createPageUrl } from "@/utils";
import { CustomOrder } from "@/api/entities";
import { CustomProduct } from "@/api/entities";
import { User } from "@/api/entities";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, ArrowRight, Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import StyleSelector from "../components/custom/StyleSelector";
import FabricColorSelector from "../components/custom/FabricColorSelector";
import MeasurementInput from "../components/custom/MeasurementInput";
import CustomizationOptions from "../components/custom/CustomizationOptions";
import Seo from "../components/Seo";
import { STAGES, humanize } from "@/lib/atelier";

// Mirrors the server-side price in backend/routes/customOrders.js (the server is authoritative)
const DEFAULT_FABRIC_COSTS = {
  cotton: 0, lawn: 10, linen: 15, silk: 40, cotton_silk: 25,
  khaddar: 15, wash_and_wear: 12, jamawar: 50, karandi: 20, boski: 30
};
const fabricKey = (name) => String(name || '').toLowerCase().trim().replace(/\s+/g, '_');

const STEPS = ["Garment", "Fabric & colour", "Measurements", "Details", "Delivery"];

const EMPTY_ORDER = {
  custom_product_id: "",
  clothing_style: "",
  fabric_type: "",
  color: "",
  measurements: { unit: "cm" },
  customizations: {},
  customer_name: "",
  customer_email: "",
  customer_phone: "",
  customer_address: { street: "", apartment: "", city: "", state: "", zip: "", country: "United States" }
};

// The order waiting for card payment (so the form can come back if the shopper cancels on Stripe)
const PAY_KEY = 'kamistorMtmPayment';

export default function CustomClothing() {
  const [currentStep, setCurrentStep] = useState(1);
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [placedOrder, setPlacedOrder] = useState(null);
  const [orderData, setOrderData] = useState(EMPTY_ORDER);
  const [previousMeasurements, setPreviousMeasurements] = useState(null);
  const [payOnline, setPayOnline] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    loadUser();
    loadProducts();
    payments.config().then(c => setPayOnline(Boolean(c.enabled))).catch(() => setPayOnline(false));
  }, []);

  // Back from Stripe: paid → thank-you page; not paid → the unpaid order is cancelled and the form comes back
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const paidNumber = params.get('paid');
    const unpaidId = params.get('unpaid');
    if (!paidNumber && !unpaidId) return;
    let saved = null;
    try { saved = JSON.parse(sessionStorage.getItem(PAY_KEY) || 'null'); } catch { saved = null; }
    if (paidNumber) {
      sessionStorage.removeItem(PAY_KEY);
      customOrdersApi.track(paidNumber)
        .then(o => setPlacedOrder({ ...o, customer_name: saved?.form?.customer_name || '', maker_name: saved?.maker_name || null, paid: true }))
        .catch(() => setPlacedOrder({ order_number: paidNumber, garment_name: 'garment', customer_name: saved?.form?.customer_name || '', paid: true }));
    } else {
      if (saved?.id === unpaidId) payments.customCancel(unpaidId, saved.key).catch(() => {});
      if (saved?.form) { setOrderData(saved.form); setCurrentStep(STEPS.length); }
      sessionStorage.removeItem(PAY_KEY);
      toast.info("Payment cancelled — nothing was charged. Your order details are still here.");
    }
    navigate('/CustomClothing', { replace: true });
  }, [location.search, navigate]);

  const loadUser = async () => {
    if (!localStorage.getItem('token')) return;
    try {
      const currentUser = await User.me();
      setOrderData(prev => ({
        ...prev,
        customer_name: prev.customer_name || currentUser.full_name || "",
        customer_email: prev.customer_email || currentUser.email || "",
        customer_phone: prev.customer_phone || currentUser.phone || ""
      }));
      // Returning customers can reuse the measurements from their most recent custom order
      const past = await CustomOrder.myOrders().catch(() => []);
      const withMeasurements = past.find(o => o.measurements && Number(o.measurements.baghal_chest) > 0);
      if (withMeasurements) setPreviousMeasurements(withMeasurements.measurements);
    } catch (error) {
      // Guests can order too
    }
  };

  const loadProducts = async () => {
    try {
      setProducts(await CustomProduct.list());
    } catch (error) {
      console.error("Error loading garments:", error);
    } finally {
      setProductsLoading(false);
    }
  };

  const update = (patch) => setOrderData(prev => ({ ...prev, ...patch }));
  const updateAddress = (patch) => setOrderData(prev => ({ ...prev, customer_address: { ...prev.customer_address, ...patch } }));

  const selectedProduct = products.find(p => p.id === orderData.custom_product_id);
  // Tailor designs set their own embroidery offer; Kamistor's garments default to $15
  const embroidery = selectedProduct?.is_tailor_design
    ? { available: Boolean(selectedProduct.customization_options?.embroidery_available), cost: Number(selectedProduct.customization_options?.embroidery_cost) || 0 }
    : { available: true, cost: Number(selectedProduct?.customization_options?.embroidery_cost) || 15 };

  const priceBreakdown = () => {
    if (!selectedProduct) return null;
    const lines = [{ label: selectedProduct.name, amount: Number(selectedProduct.base_price) || 0 }];
    if (orderData.fabric_type) {
      const fabrics = selectedProduct.available_fabrics || [];
      const fabric = fabrics.find(f => fabricKey(f.fabric) === fabricKey(orderData.fabric_type));
      const cost = fabric ? Number(fabric.additional_cost) || 0 : (fabrics.length === 0 ? DEFAULT_FABRIC_COSTS[fabricKey(orderData.fabric_type)] || 0 : 0);
      lines.push({ label: `${humanize(fabric?.fabric || orderData.fabric_type)} fabric`, amount: cost });
    }
    if (orderData.customizations?.embroidery && embroidery.available) {
      lines.push({ label: "Embroidery", amount: embroidery.cost });
    }
    return { lines, total: lines.reduce((sum, l) => sum + l.amount, 0) };
  };
  const pricing = priceBreakdown();

  const stepComplete = (step) => {
    const m = orderData.measurements;
    const a = orderData.customer_address;
    switch (step) {
      case 1: return Boolean(selectedProduct);
      case 2: return Boolean(orderData.fabric_type && orderData.color);
      case 3: return Boolean(m?.qad_height && m?.baghal_chest && m?.shanah_shoulder && m?.asteen_sleeve);
      case 4: return true;
      case 5: return Boolean(orderData.customer_name && /\S+@\S+\.\S+/.test(orderData.customer_email) &&
        orderData.customer_phone && addressComplete(a));
      default: return false;
    }
  };

  const goTo = (step) => {
    setCurrentStep(step);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNext = () => {
    if (!stepComplete(currentStep)) {
      toast.error(currentStep === 3 ? "Please enter length, chest, shoulder and sleeve." : "Please complete this step first.");
      return;
    }
    goTo(currentStep + 1);
  };

  const handleSubmit = async () => {
    if (!stepComplete(5)) {
      toast.error("Please complete your delivery details.");
      return;
    }
    setSubmitting(true);
    try {
      const order = await CustomOrder.create({
        ...orderData,
        clothing_style: selectedProduct.style
      });
      if (order.pay_online) {
        // Card payment on Stripe's secure page; the form is kept in case the shopper comes back without paying
        sessionStorage.setItem(PAY_KEY, JSON.stringify({ id: order.id, key: order.access_key, form: orderData, maker_name: selectedProduct.is_tailor_design ? selectedProduct.maker_name : null }));
        const { url } = await payments.customCheckout(order.id, order.access_key);
        window.location.href = url;
        return;
      }
      setPlacedOrder({ ...order, maker_name: selectedProduct.is_tailor_design ? selectedProduct.maker_name : null });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      console.error("Error creating order:", error);
      toast.error(error.response?.data?.error || "We couldn't place your order. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const seo = (
    <Seo
      title="Custom-Made Shalwar Kameez & Menswear in Sacramento | Kamistor"
      description="Order made-to-measure shalwar kameez and traditional menswear from Kamistor in Sacramento. Choose your fabric and colour, enter your measurements, and track your garment from cutting to delivery."
      path="/CustomClothing"
    />
  );

  if (placedOrder) {
    return (
      <div className="bg-cream min-h-[70vh]">
        {seo}
        <div className="container-x py-16 md:py-24 max-w-3xl">
          <p className="eyebrow">{placedOrder.paid ? "Payment received" : "Order received"}</p>
          <h1 className="mt-3 font-display text-5xl md:text-6xl leading-[1.05] text-ink">Thank you{placedOrder.customer_name ? `, ${placedOrder.customer_name.split(' ')[0]}` : ''}.</h1>
          <p className="mt-6 text-lg text-ink-soft leading-relaxed">
            Your {placedOrder.garment_name} is order <strong className="text-ink">{placedOrder.order_number}</strong>.
            {placedOrder.paid
              ? <> Your card payment went through and a receipt is on its way by email. We'll check your measurements, then hand it to {placedOrder.maker_name ? `${placedOrder.maker_name}, who designed it` : 'a tailor'}.</>
              : <> We'll check your measurements, confirm the price and payment with you, then hand it to {placedOrder.maker_name ? `${placedOrder.maker_name}, who designed it` : 'a tailor'}.</>}
            You can follow every stage — cutting, stitching, finishing, quality check and shipping — with your order number.
          </p>
          <ol className="mt-10 grid grid-cols-2 sm:grid-cols-5 gap-px bg-ink/10 border border-ink/10">
            {['pending', 'assigned', 'stitching', 'quality_check', 'shipped'].map((key, i) => (
              <li key={key} className={`bg-cream px-4 py-4 ${i === 0 ? 'text-ink' : 'text-ink-muted'}`}>
                <span className="block text-xs tabular-nums">0{i + 1}</span>
                <span className="mt-1 block text-sm font-medium">{STAGES.find(s => s.key === key).customer}</span>
              </li>
            ))}
          </ol>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link to={createPageUrl(`TrackOrder?tracking=${placedOrder.order_number}`)} className="btn-ink">Track this order</Link>
            <Link to={createPageUrl("Shop")} className="btn-ghost">Continue shopping</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-cream min-h-screen">
      {seo}
      <header className="border-b border-ink/10">
        <div className="container-x pt-12 pb-8 md:pt-16">
          <p className="eyebrow">Made to measure</p>
          <h1 className="mt-3 font-display text-5xl md:text-6xl leading-[1.02] text-ink max-w-3xl">
            Cut to your measurements, stitched by hand.
          </h1>
          <p className="mt-4 max-w-2xl text-ink-soft leading-relaxed">
            Choose a garment, a fabric and a colour, give us your measurements, and a Kamistor tailor makes it for you.
            You can follow your order through every stage until it reaches your door.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <ConsultationButton label="Not sure? Free video consultation in Dari, Pashto, Urdu or English" className="font-semibold text-rose-700 underline-offset-4 hover:underline" />
            <Link to="/FitPromise" className="text-ink-soft underline underline-offset-4">Our Fit Promise</Link>
            <Link to="/Join" className="text-ink-soft underline underline-offset-4">Are you a tailor? Sell your designs</Link>
          </div>

          <nav aria-label="Order steps" className="mt-10">
            <ol className="flex gap-6 overflow-x-auto pb-1 text-sm">
              {STEPS.map((title, i) => {
                const step = i + 1;
                const done = step < currentStep;
                const active = step === currentStep;
                return (
                  <li key={title} className="shrink-0">
                    <button
                      type="button"
                      disabled={step > currentStep}
                      onClick={() => goTo(step)}
                      aria-current={active ? 'step' : undefined}
                      className={`flex items-center gap-2 border-b-2 pb-2 transition-colors ${
                        active ? 'border-ink text-ink font-semibold' : done ? 'border-transparent text-ink-soft hover:text-ink' : 'border-transparent text-ink-muted'
                      }`}
                    >
                      <span className="tabular-nums text-xs">{done ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : `0${step}`}</span>
                      {title}
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>
        </div>
      </header>

      <div className="container-x py-10 grid lg:grid-cols-[1fr_320px] gap-10 lg:gap-14 items-start">
        <section aria-live="polite">
          {currentStep === 1 && (
            <StyleSelector
              selectedId={orderData.custom_product_id}
              products={products}
              loading={productsLoading}
              onSelect={(product) => update({
                custom_product_id: product.id,
                clothing_style: product.style,
                // A different garment may offer different fabrics and colours
                fabric_type: product.id === orderData.custom_product_id ? orderData.fabric_type : "",
                color: product.id === orderData.custom_product_id ? orderData.color : ""
              })}
            />
          )}

          {currentStep === 2 && (
            <FabricColorSelector
              fabric={orderData.fabric_type}
              color={orderData.color}
              onFabricChange={(fabric) => update({ fabric_type: fabric })}
              onColorChange={(color) => update({ color })}
              selectedProduct={selectedProduct}
            />
          )}

          {currentStep === 3 && (
            <MeasurementInput
              measurements={orderData.measurements}
              onChange={(measurements) => update({ measurements })}
              previousMeasurements={previousMeasurements}
            />
          )}

          {currentStep === 4 && (
            <CustomizationOptions
              customizations={orderData.customizations}
              onChange={(customizations) => update({ customizations })}
              embroidery={embroidery}
            />
          )}

          {currentStep === 5 && (
            <div className="bg-white border border-ink/10 p-6 md:p-8">
              <h2 className="font-display text-3xl text-ink">Where should we send it?</h2>
              <p className="mt-1 text-sm text-ink-muted">We'll use your phone number only to confirm details about your order.</p>

              <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-5">
                <Field id="name" label="Full name" value={orderData.customer_name} onChange={v => update({ customer_name: v })} autoComplete="name" />
                <Field id="email" label="Email" type="email" value={orderData.customer_email} onChange={v => update({ customer_email: v })} autoComplete="email" />
                <Field id="phone" label="Phone" type="tel" value={orderData.customer_phone} onChange={v => update({ customer_phone: v })} autoComplete="tel" />
                <div className="md:col-span-2">
                  <AddressFields
                    value={orderData.customer_address}
                    onChange={(addr) => updateAddress(addr)}
                    idPrefix="mtm"
                    inputClassName="rounded-none border-ink/20 bg-white focus-visible:ring-ink"
                    labelClassName="text-ink-soft"
                  />
                </div>
              </div>
            </div>
          )}

          {currentStep === STEPS.length && (
            <p className="mt-8 rounded-md border border-gold/40 bg-white px-4 py-3 text-sm text-ink-soft">
              <strong className="text-ink">Made just for you — final sale.</strong> Made-to-measure garments are cut to your measurements,
              so they can't be returned for a refund. If it doesn't match the measurements you gave us, our{" "}
              <Link to="/FitPromise" className="font-semibold text-rose-700 underline underline-offset-2">Fit Promise</Link> covers a free alteration or remake.
            </p>
          )}

          {currentStep === STEPS.length && (
            <p className="mt-3 text-sm text-ink-soft">
              {payOnline
                ? "Next you'll pay by card on Stripe's secure page — Kamistor never sees your card number. Your tailor starts once the payment is through."
                : "Online card payment isn't switched on yet. Place your order and we'll contact you to arrange payment before anything is cut."}
            </p>
          )}

          <div className="mt-10 flex items-center justify-between border-t border-ink/10 pt-6">
            <button
              type="button"
              onClick={() => goTo(currentStep - 1)}
              disabled={currentStep === 1}
              className="inline-flex items-center gap-2 text-sm font-medium text-ink-soft hover:text-ink disabled:invisible"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back
            </button>
            {currentStep < STEPS.length ? (
              <button type="button" onClick={handleNext} className="btn-ink">
                Continue <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <button type="button" onClick={handleSubmit} disabled={submitting} className="btn-ink disabled:opacity-60">
                {submitting
                  ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> {payOnline ? "Opening secure payment…" : "Placing order…"}</>
                  : payOnline ? `Pay${pricing ? ` $${pricing.total.toFixed(2)}` : ''} by card` : "Place order"}
              </button>
            )}
          </div>
        </section>

        <aside className="lg:sticky lg:top-24 bg-white border border-ink/10 p-6" aria-label="Order summary">
          <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-muted">Your order</h2>
          {pricing ? (
            <>
              <dl className="mt-5 space-y-3 text-sm">
                {pricing.lines.map(line => (
                  <div key={line.label} className="flex justify-between gap-4">
                    <dt className="text-ink-soft capitalize">{line.label}</dt>
                    <dd className="tabular-nums text-ink">{line.amount ? `$${line.amount.toFixed(2)}` : 'Included'}</dd>
                  </div>
                ))}
                {orderData.color && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-ink-soft">Colour</dt>
                    <dd className="text-ink">{orderData.color}</dd>
                  </div>
                )}
              </dl>
              <div className="mt-5 flex items-baseline justify-between border-t border-ink/10 pt-4">
                <span className="text-sm font-semibold text-ink">Estimated total</span>
                <span className="font-display text-3xl tabular-nums text-ink">${pricing.total.toFixed(2)}</span>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-ink-muted">
                Ready in about {selectedProduct.production_time_days || 14} days, plus shipping.
                We confirm the final price and payment with you before cutting begins.
              </p>
            </>
          ) : (
            <p className="mt-4 text-sm text-ink-muted">Choose a garment to see the price.</p>
          )}
        </aside>
      </div>
    </div>
  );
}

function Field({ id, label, optional, onChange, ...props }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="text-ink-soft">
        {label}{optional && <span className="text-ink-muted font-normal"> (optional)</span>}
      </Label>
      <Input id={id} onChange={(e) => onChange(e.target.value)} required={!optional} className="h-11 rounded-none border-ink/20 bg-white focus-visible:ring-ink" {...props} />
    </div>
  );
}
