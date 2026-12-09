"use client";

import { useEffect, useState } from "react";
import {
  User,
  Trash2,
  Truck,
  Store,
  Plus,
  Minus,
  ShoppingCart,
  X,
  Check,
  MapPin,
  Phone,
  StickyNote,
  CalendarDays,
  Search,
  Leaf,
  Package,
  IdCard,
  Mail,
} from "lucide-react";
import { Modal, useNoWheelScroll } from "../../components/ui";
import {
  collection,
  doc,
  setDoc,
  updateDoc,
  getDocs,
} from "firebase/firestore";
import { db } from "../../firebaseConfig";
import { saldoPendiente, type EstadoPago } from "../pagoHelpers";
import {
  COURIERS,
  REGIONES,
  comunasDe,
  formatearRut,
  validarEmail,
  validarRut,
  type Courier,
} from "../envios/helpers";

type Planta = {
  idFirebase: string;
  nombre: string;
  stock: number;
  precio: {
    valor: number;
    tipo: string;
    disponible: boolean;
  };
};

/** Rubro del ítem dentro de lo que aporta el compañero. Separa las macetas
    del resto para poder cuadrar cada parte por separado. */
type RubroCompanero = "maceta" | "otro";

type CartItem = {
  id: string;
  name: string;
  price: number;
  quantity: number;
  /** El monto de este ítem es del compañero de ventas, no ingreso del vivero.
      El cliente igual lo paga dentro del total; solo cambia a quién le toca. */
  esDeCompanero?: boolean;
  /** Solo aplica si `esDeCompanero`. */
  rubroCompanero?: RubroCompanero;
};

type DeliveryType = "delivery" | "retiro" | "envio";

const SECTORES = [
  "Norte Oriente (Bicentenario, Las Rastras)",
  "Norte Poniente (Barrio Norte, Las Américas, Sandoval)",
  "Sur Oriente (Valles de Talca, San Miguel, Don Sebastián)",
  "Sur Poniente (La Florida, Faustino, Nueva Holanda, Doña Ignacia)",
  "Otro sector",
];

type EditingOrderType = {
  idFirebase: string;
  customer_name: string;
  delivery_type?: DeliveryType;
  delivery_fee?: number;
  address?: string;
  phone?: string;
  notes?: string;
  estado_pago?: EstadoPago;
  monto_abonado?: number;
  delivery_day?: string;
  sector?: string;
  /* Envío a regiones: datos del destinatario para la etiqueta del courier. */
  envio_rut?: string;
  envio_email?: string;
  envio_comuna?: string;
  envio_region?: string;
  envio_courier?: string;
  items: {
    product_id?: string;
    nombre?: string;
    quantity: number;
    unit_price: number;
    es_de_companero?: boolean;
    rubro_companero?: string;
  }[];
};

type Props = Readonly<{
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  editingOrder?: EditingOrderType | null;
}>;

const newId = () =>
  `i-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

/** Los tres estados, en el orden en que se piensan al cerrar una venta. */
const OPCIONES_PAGO: ReadonlyArray<{
  valor: EstadoPago;
  etiqueta: string;
  activo: string;
}> = [
  {
    valor: "pagado",
    etiqueta: "Pagado",
    activo: "bg-emerald-500 border-emerald-500 text-white shadow-sm",
  },
  {
    valor: "abonado",
    etiqueta: "Abonado",
    activo: "bg-amber-500 border-amber-500 text-white shadow-sm",
  },
  {
    valor: "por_pagar",
    etiqueta: "Por pagar",
    activo: "bg-rose-500 border-rose-500 text-white shadow-sm",
  },
];

export default function OrderModal({
  isOpen,
  onClose,
  onSuccess,
  editingOrder,
}: Props) {
  const bloquearRueda = useNoWheelScroll();
  const [customer, setCustomer] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [deliveryType, setDeliveryType] = useState<DeliveryType>("retiro");
  const [deliveryFee, setDeliveryFee] = useState(0);
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [estadoPago, setEstadoPago] = useState<EstadoPago>("por_pagar");
  const [montoAbonado, setMontoAbonado] = useState("");
  const [deliveryDay, setDeliveryDay] = useState("");
  const [sector, setSector] = useState("");
  const [sectorOtro, setSectorOtro] = useState("");
  const [manualTotal, setManualTotal] = useState("");

  // Envío a regiones
  const [envioRut, setEnvioRut] = useState("");
  const [envioEmail, setEnvioEmail] = useState("");
  const [envioComuna, setEnvioComuna] = useState("");
  const [envioRegion, setEnvioRegion] = useState("");
  const [envioCourier, setEnvioCourier] = useState<Courier | "">("");

  // Inventario
  const [plantas, setPlantas] = useState<Planta[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [modoInventario, setModoInventario] = useState(true);

  // Form para nuevo item manual
  const [itemName, setItemName] = useState("");
  const [itemPrice, setItemPrice] = useState("");
  const [itemQty, setItemQty] = useState("1");

  useEffect(() => {
    if (!isOpen) return;
    getDocs(collection(db, "Plantas")).then((snap) => {
      const list: Planta[] = [];
      snap.forEach((d) => {
        const data = d.data();
        list.push({ idFirebase: d.id, ...data } as Planta);
      });
      list.sort((a, b) => a.nombre.localeCompare(b.nombre));
      setPlantas(list);
    });
  }, [isOpen]);

  useEffect(() => {
    if (editingOrder && isOpen) {
      setCustomer(editingOrder.customer_name);
      setDeliveryType(editingOrder.delivery_type || "retiro");
      setDeliveryFee(editingOrder.delivery_fee || 0);
      setAddress(editingOrder.address || "");
      setPhone(editingOrder.phone || "");
      setNotes(editingOrder.notes || "");
      setEstadoPago(editingOrder.estado_pago ?? "por_pagar");
      setMontoAbonado(
        editingOrder.monto_abonado ? String(editingOrder.monto_abonado) : "",
      );
      setDeliveryDay(editingOrder.delivery_day || "");
      setEnvioRut(editingOrder.envio_rut || "");
      setEnvioEmail(editingOrder.envio_email || "");
      setEnvioComuna(editingOrder.envio_comuna || "");
      setEnvioRegion(editingOrder.envio_region || "");
      setEnvioCourier((editingOrder.envio_courier as Courier) || "");

      const sectorGuardado = editingOrder.sector || "";
      if (sectorGuardado && !SECTORES.includes(sectorGuardado)) {
        setSector("Otro sector");
        setSectorOtro(sectorGuardado);
      } else {
        setSector(sectorGuardado);
        setSectorOtro("");
      }

      // Si el total guardado no coincide con el subtotal calculado, asumimos que fue manual
      const calcSubtotal = editingOrder.items.reduce(
        (a, i) => a + (i.unit_price || 0) * (i.quantity || 0),
        0,
      );
      const fee = editingOrder.delivery_fee || 0;
      const calcTotal = calcSubtotal + fee;
      const guardado = (editingOrder as { total_amount?: number }).total_amount;
      if (typeof guardado === "number" && guardado > 0 && guardado !== calcTotal) {
        setManualTotal(String(guardado - fee));
      } else {
        setManualTotal("");
      }

      const loadedCart: CartItem[] = editingOrder.items.map((item) => ({
        id: item.product_id || newId(),
        name: item.nombre || "Planta",
        price: item.unit_price,
        quantity: item.quantity,
        esDeCompanero: item.es_de_companero ?? false,
        // Sin rubro guardado queda undefined: la vista lo muestra como "Otro"
        // pero no lo escribe, para no clasificar a ciegas un pedido viejo.
        rubroCompanero:
          item.rubro_companero === "maceta"
            ? "maceta"
            : item.rubro_companero === "otro"
              ? "otro"
              : undefined,
      }));
      setCart(loadedCart);
    } else if (isOpen) {
      setCustomer("");
      setCart([]);
      setDeliveryType("retiro");
      setDeliveryFee(0);
      setAddress("");
      setPhone("");
      setEstadoPago("por_pagar");
      setMontoAbonado("");
      setNotes("");
      setDeliveryDay("");
      setSector("");
      setSectorOtro("");
      setManualTotal("");
      setEnvioRut("");
      setEnvioEmail("");
      setEnvioComuna("");
      setEnvioRegion("");
      setEnvioCourier("");
    }
    setItemName("");
    setItemPrice("");
    setItemQty("1");
  }, [editingOrder, isOpen]);

  const addItem = () => {
    const name = itemName.trim();
    const price = Number(itemPrice) || 0;
    const qty = Math.max(1, Number(itemQty) || 1);
    if (!name) return;
    setCart((prev) => [
      ...prev,
      { id: newId(), name, price, quantity: qty },
    ]);
    setItemName("");
    setItemPrice("");
    setItemQty("1");
  };

  const updateQuantity = (id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.id === id ? { ...item, quantity: item.quantity + delta } : item,
        )
        .filter((item) => item.quantity > 0),
    );
  };

  const removeItem = (id: string) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
  };

  const toggleCompanero = (id: string) => {
    setCart((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              esDeCompanero: !item.esDeCompanero,
              // El rubro se elige a mano; hasta entonces queda sin clasificar.
              rubroCompanero: item.rubroCompanero,
            }
          : item,
      ),
    );
  };

  const setRubroCompanero = (id: string, rubro: RubroCompanero) => {
    setCart((prev) =>
      prev.map((item) => (item.id === id ? { ...item, rubroCompanero: rubro } : item)),
    );
  };

  const subtotalCalculado = cart.reduce(
    (acc, item) => acc + item.price * item.quantity,
    0,
  );
  // Ítems marcados como venta del compañero.
  const itemsCompanero = cart.reduce(
    (acc, item) =>
      item.esDeCompanero ? acc + item.price * item.quantity : acc,
    0,
  );
  const manualTotalNum = Number(manualTotal);
  const usaManual = manualTotal.trim() !== "" && !Number.isNaN(manualTotalNum);
  const subtotalOrder = usaManual ? manualTotalNum : subtotalCalculado;
  const feeDelivery = deliveryType === "delivery" ? deliveryFee : 0;
  const totalOrder = subtotalOrder + feeDelivery;

  // El delivery siempre es del compañero; los ítems solo si se marcan. El
  // cliente paga el total completo — esto solo dice a quién le toca cada monto.
  // Con total manual el monto escrito a mano no se puede repartir entre los
  // ítems, así que ahí solo se reparte el delivery.
  const companeroItemsAplicable = usaManual ? 0 : itemsCompanero;
  const totalCompanero = companeroItemsAplicable + feeDelivery;
  const hayCompanero = totalCompanero > 0;
  const totalVivero = totalOrder - totalCompanero;
  const totalItems = cart.reduce((acc, item) => acc + item.quantity, 0);

  const handleSaveOrder = async () => {
    if (!customer || cart.length === 0) {
      alert("Falta el cliente o las plantas del pedido");
      return;
    }

    if (deliveryType === "envio") {
      // La etiqueta del courier no sirve si le falta cualquiera de estos.
      if (!validarRut(envioRut)) {
        alert("El RUT no es válido. Revísalo antes de guardar el envío.");
        return;
      }
      if (!phone.trim()) {
        alert("Falta el teléfono para el envío");
        return;
      }
      if (!address.trim() || !envioComuna.trim() || !envioRegion) {
        alert("Falta la dirección, la comuna o la región del envío");
        return;
      }
      if (!validarEmail(envioEmail)) {
        alert("El correo electrónico no es válido");
        return;
      }
      if (!envioCourier) {
        alert("Elige el courier del envío");
        return;
      }
    }

    setIsSaving(true);

    try {
      const itemsToSave = cart.map((item) => ({
        nombre: item.name,
        quantity: item.quantity,
        unit_price: item.price,
        es_de_companero: item.esDeCompanero ?? false,
        // Solo tiene sentido si el ítem es suyo. Si nunca se eligió rubro
        // queda null: es "sin clasificar", distinto de un "otro" explícito.
        rubro_companero: item.esDeCompanero
          ? (item.rubroCompanero ?? null)
          : null,
      }));

      const esEnvio = deliveryType === "envio";

      const deliveryData = {
        delivery_type: deliveryType,
        // El envío a regiones lo paga el cliente al recibir, así que nunca
        // suma al total del pedido.
        delivery_fee: deliveryType === "delivery" ? deliveryFee : 0,
        address:
          deliveryType === "delivery" || esEnvio ? address.trim() : "",
        // Datos del destinatario: solo viajan si el pedido es un envío.
        envio_rut: esEnvio ? formatearRut(envioRut) : "",
        envio_email: esEnvio ? envioEmail.trim() : "",
        envio_comuna: esEnvio ? envioComuna.trim() : "",
        envio_region: esEnvio ? envioRegion : "",
        envio_courier: esEnvio ? envioCourier : "",
        phone: phone.trim(),
        notes: notes.trim(),
        estado_pago: estadoPago,
        // El monto solo tiene sentido en un abono: en los otros estados se
        // guarda 0 para que no quede un número viejo contradiciendo la marca.
        monto_abonado: estadoPago === "abonado" ? Number(montoAbonado) || 0 : 0,
        delivery_day: deliveryType === "delivery" ? deliveryDay : "",
        sector:
          deliveryType === "delivery"
            ? sector === "Otro sector"
              ? sectorOtro.trim()
              : sector
            : "",
      };

      if (editingOrder) {
        await updateDoc(doc(db, "Transacciones", editingOrder.idFirebase), {
          customer_name: customer,
          total_amount: totalOrder,
          items: itemsToSave,
          ...deliveryData,
        });
      } else {
        const nuevoPedidoRef = doc(collection(db, "Transacciones"));
        await setDoc(nuevoPedidoRef, {
          tipo: "pedido",
          status: "pending",
          customer_name: customer,
          total_amount: totalOrder,
          items: itemsToSave,
          created_at: new Date().toISOString(),
          ...deliveryData,
        });
      }

      onSuccess();
      onClose();
    } catch (error) {
      console.error(error);
      alert("Error al guardar pedido en Firebase");
    } finally {
      setIsSaving(false);
    }
  };

  const formatCLP = (n: number) => `$${n.toLocaleString("es-CL")}`;

  // Lo que faltaría cobrar con lo que hay escrito ahora en el formulario.
  const saldo = saldoPendiente({
    estado_pago: estadoPago,
    monto_abonado: Number(montoAbonado) || 0,
    total_amount: totalOrder,
  });

  const itemsLabel = totalItems === 1 ? "planta" : "plantas";
  const headerSubtitle =
    totalItems === 0
      ? "Anota las plantas del pedido"
      : `${totalItems} ${itemsLabel} en el pedido`;

  return (
    // Header propio (icono, subtítulo y fondo decorativo) dentro del shell
    // compartido: por eso hideCloseButton y className="p-0".
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="md"
      hideCloseButton
      className="p-0"
    >
      <div className="relative flex flex-col -m-4 sm:-m-5">
        {/* Fondo decorativo */}
        <div className="pointer-events-none absolute inset-0 opacity-50">
          <div className="absolute -top-20 -left-20 w-64 h-64 bg-amber-300/30 rounded-full blur-3xl" />
          <div className="absolute -bottom-20 -right-20 w-64 h-64 bg-milokira-lila/20 rounded-full blur-3xl" />
        </div>

        {/* Header */}
        <div className="relative z-10 flex items-center justify-between px-5 sm:px-7 py-4 sm:py-5 border-b border-stone-100 bg-white/80 backdrop-blur-xl">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 sm:h-11 sm:w-11 rounded-xl bg-linear-to-br from-amber-400 to-amber-500 flex items-center justify-center shadow-md shadow-amber-300/50 shrink-0">
              <ShoppingCart size={20} className="text-white" strokeWidth={2.5} />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black text-stone-800 tracking-tight truncate">
                {editingOrder ? "Editar pedido" : "Nuevo pedido"}
              </h2>
              <p className="text-[11px] sm:text-xs text-stone-500 font-medium">
                {headerSubtitle}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="shrink-0 p-2 rounded-xl bg-stone-100 hover:bg-rose-50 text-stone-500 hover:text-rose-500 border border-stone-200 transition-all"
            aria-label="Cerrar"
          >
            <X size={18} />
          </button>
        </div>

        {/* Contenido scrolleable */}
        <div className="relative z-10 flex-1 overflow-y-auto px-5 sm:px-7 py-5 space-y-4">
          {/* Cliente */}
          <div>
            <label
              htmlFor="order-customer"
              className="text-[10px] sm:text-xs text-stone-500 font-bold uppercase tracking-widest ml-1"
            >
              Cliente
            </label>
            <div className="relative mt-1.5">
              <User
                className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
                size={16}
              />
              <input
                id="order-customer"
                placeholder="@cliente o nombre"
                className="w-full pl-10 pr-3 py-3 bg-stone-50 border border-stone-200 rounded-xl text-stone-700 text-sm outline-none focus:bg-white focus:border-amber-400 transition-colors placeholder:text-stone-400"
                value={customer}
                onChange={(e) => setCustomer(e.target.value)}
              />
            </div>
          </div>

          {/* Plantas del pedido (lo más importante, va arriba) */}
          <div className="bg-emerald-50 border-2 border-emerald-500 rounded-2xl p-3 sm:p-4 shadow-md shadow-emerald-200">
            <div className="flex items-center justify-between mb-2.5 px-1">
              <div className="flex items-center gap-2">
                <span className="text-xs sm:text-sm text-emerald-700 font-black uppercase tracking-widest">
                  Plantas del pedido
                </span>
                {cart.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black shadow-sm">
                    {cart.length}
                  </span>
                )}
              </div>
              {cart.length > 0 && (
                <button
                  onClick={() => setCart([])}
                  className="text-[10px] text-stone-500 hover:text-rose-500 font-bold uppercase tracking-wide transition-colors"
                >
                  Vaciar
                </button>
              )}
            </div>

            {cart.length > 0 && (
              <div className="space-y-2 mb-3">
                {cart.map((item) => (
                  <div
                    key={item.id}
                    className={`bg-white border rounded-xl p-2.5 shadow-sm transition-colors ${
                      item.esDeCompanero
                        ? "border-milokira-lila bg-milokira-lila/5"
                        : "border-stone-200"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <p className="text-stone-800 text-base sm:text-lg font-bold leading-tight flex-1">
                        {item.name}
                      </p>
                      <button
                        onClick={() => removeItem(item.id)}
                        className="text-stone-400 hover:text-rose-500 shrink-0 transition-colors"
                        aria-label="Eliminar"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1 bg-stone-100 rounded-lg border border-stone-200 p-0.5">
                        <button
                          onClick={() => updateQuantity(item.id, -1)}
                          className="p-1.5 text-stone-500 hover:text-stone-800 hover:bg-white rounded-md transition-colors"
                          aria-label="Restar"
                        >
                          <Minus size={12} />
                        </button>
                        <span className="min-w-6 text-center text-xs font-bold text-stone-800">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => updateQuantity(item.id, 1)}
                          className="p-1.5 text-stone-500 hover:text-stone-800 hover:bg-white rounded-md transition-colors"
                          aria-label="Sumar"
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                      <span
                        className={`font-black text-sm font-mono ${
                          item.esDeCompanero ? "text-purple-700" : "text-emerald-700"
                        }`}
                      >
                        {formatCLP(item.price * item.quantity)}
                      </span>
                    </div>

                    {/* Marca el ítem como venta del compañero: el cliente lo
                        paga igual, pero el monto no es ingreso del vivero. */}
                    <label className="mt-2 pt-2 border-t border-stone-100 flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={item.esDeCompanero ?? false}
                        onChange={() => toggleCompanero(item.id)}
                        className="w-3.5 h-3.5 accent-milokira-lila cursor-pointer"
                      />
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider ${
                          item.esDeCompanero ? "text-purple-700" : "text-stone-400"
                        }`}
                      >
                        Cobra el compañero
                      </span>
                    </label>

                    {/* Rubro: separa las macetas del resto de lo suyo para
                        poder cuadrar cada parte por separado. */}
                    {item.esDeCompanero && (
                      <div className="mt-2 flex gap-1 bg-stone-100 rounded-lg p-0.5 border border-stone-200">
                        {(
                          [
                            { valor: "maceta", texto: "Maceta" },
                            { valor: "otro", texto: "Otro" },
                          ] as const
                        ).map((opcion) => {
                          const activo =
                            (item.rubroCompanero ?? "otro") === opcion.valor;
                          return (
                            <button
                              key={opcion.valor}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setRubroCompanero(item.id, opcion.valor);
                              }}
                              className={`flex-1 py-1 rounded-md text-[10px] font-black uppercase tracking-wider transition-all ${
                                activo
                                  ? "bg-white text-purple-700 shadow-sm"
                                  : "text-stone-500 hover:text-stone-700"
                              }`}
                            >
                              {opcion.texto}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Tabs: inventario / manual */}
            <div className="flex gap-1 bg-stone-100 rounded-lg p-0.5 border border-stone-200 mb-2">
              <button
                type="button"
                onClick={() => setModoInventario(true)}
                className={`flex-1 py-1.5 rounded-md text-[10px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1 ${
                  modoInventario ? "bg-white text-emerald-700 shadow-sm" : "text-stone-500 hover:text-stone-700"
                }`}
              >
                <Leaf size={11} strokeWidth={2.5} />
                Del inventario
              </button>
              <button
                type="button"
                onClick={() => setModoInventario(false)}
                className={`flex-1 py-1.5 rounded-md text-[10px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1 ${
                  !modoInventario ? "bg-white text-stone-700 shadow-sm" : "text-stone-500 hover:text-stone-700"
                }`}
              >
                <Plus size={11} strokeWidth={2.5} />
                Manual
              </button>
            </div>

            {modoInventario ? (
              /* Selector de inventario */
              <div className="bg-white border-2 border-dashed border-emerald-400 rounded-xl p-3 space-y-2">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none" size={13} />
                  <input
                    placeholder="Buscar planta..."
                    className="w-full pl-9 pr-3 py-2.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-700 outline-none focus:bg-white focus:border-emerald-400 text-xs sm:text-sm placeholder:text-stone-400"
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                  />
                </div>
                <div className="max-h-48 overflow-y-auto space-y-1 pr-0.5">
                  {plantas
                    .filter((p) =>
                      p.nombre.toLowerCase().includes(busqueda.toLowerCase()),
                    )
                    .map((planta) => {
                      const enCarrito = cart.find((c) => c.id === planta.idFirebase);
                      const sinStock = planta.stock <= 0;
                      return (
                        <button
                          key={planta.idFirebase}
                          type="button"
                          disabled={sinStock}
                          onClick={() => {
                            if (enCarrito) {
                              updateQuantity(planta.idFirebase, 1);
                            } else {
                              setCart((prev) => [
                                ...prev,
                                {
                                  id: planta.idFirebase,
                                  name: planta.nombre,
                                  price: planta.precio?.valor ?? 0,
                                  quantity: 1,
                                },
                              ]);
                            }
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-left transition-all active:scale-[0.98] ${
                            sinStock
                              ? "bg-stone-50 border-stone-200 opacity-40 cursor-not-allowed"
                              : enCarrito
                              ? "bg-emerald-50 border-emerald-400 text-emerald-800"
                              : "bg-white border-stone-200 hover:border-emerald-300 hover:bg-emerald-50/50 text-stone-700"
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {enCarrito && (
                              <span className="shrink-0 w-4 h-4 rounded-full bg-emerald-500 flex items-center justify-center">
                                <Check size={9} strokeWidth={3} className="text-white" />
                              </span>
                            )}
                            <span className="text-xs font-bold truncate">{planta.nombre}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-[10px] text-stone-500">
                              Stock: <span className={planta.stock <= 3 ? "text-amber-600 font-bold" : ""}>{planta.stock}</span>
                            </span>
                            <span className="text-xs font-mono font-bold text-emerald-700">
                              {planta.precio?.valor ? `$${planta.precio.valor.toLocaleString("es-CL")}` : "—"}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  {plantas.filter((p) => p.nombre.toLowerCase().includes(busqueda.toLowerCase())).length === 0 && (
                    <p className="text-center text-stone-400 text-xs py-4">Sin resultados</p>
                  )}
                </div>
              </div>
            ) : (
              /* Form manual */
              <div className="bg-white border-2 border-dashed border-emerald-400 rounded-xl p-3 space-y-2">
                <input
                  placeholder="Nombre de la planta"
                  className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-700 outline-none focus:bg-white focus:border-amber-400 text-xs sm:text-sm placeholder:text-stone-400"
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addItem();
                    }
                  }}
                />
                <div className="flex gap-2">
                  <input
                    type="number"
                    onWheel={bloquearRueda}
                    min="0"
                    placeholder="Precio $"
                    className="flex-1 px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-700 outline-none focus:bg-white focus:border-amber-400 text-xs sm:text-sm placeholder:text-stone-400"
                    value={itemPrice}
                    onChange={(e) => setItemPrice(e.target.value)}
                  />
                  <input
                    type="number"
                    onWheel={bloquearRueda}
                    min="1"
                    placeholder="Cant"
                    className="w-20 px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-700 text-center font-bold outline-none focus:bg-white focus:border-amber-400 text-xs sm:text-sm placeholder:text-stone-400"
                    value={itemQty}
                    onChange={(e) => setItemQty(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={addItem}
                    disabled={!itemName.trim()}
                    className="shrink-0 px-3 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs flex items-center gap-1 transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed shadow-md shadow-emerald-300"
                    aria-label="Agregar planta"
                  >
                    <Plus size={14} strokeWidth={3} />
                  </button>
                </div>
              </div>
            )}

            {/* Total manual */}
            <div className="mt-3 pt-3 border-t border-emerald-500/30">
              <label
                htmlFor="manual-total"
                className="block text-[10px] font-bold text-emerald-700 uppercase tracking-widest mb-1.5 px-1"
              >
                Total $ (opcional, lo escribes tú)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-500 font-bold text-sm">
                  $
                </span>
                <input
                  id="manual-total"
                  type="text"
                  inputMode="numeric"
                  placeholder={
                    subtotalCalculado > 0
                      ? `Sugerido: ${subtotalCalculado.toLocaleString("es-CL")}`
                      : "Ej: 25000"
                  }
                  value={manualTotal}
                  onChange={(e) =>
                    setManualTotal(e.target.value.replace(/\D/g, ""))
                  }
                  className="w-full pl-7 pr-3 py-2.5 bg-white border border-emerald-300 rounded-lg text-stone-700 outline-none focus:border-emerald-500 text-sm placeholder:text-stone-400 font-bold"
                />
              </div>
              <p className="text-[10px] text-stone-500 mt-1 px-1">
                Si lo dejas vacío se calcula automático sumando los precios de cada planta.
              </p>
            </div>
          </div>

          {/* Estado de pago */}
          <div className="mb-4">
            <span className="block text-[10px] font-bold text-stone-500 uppercase tracking-widest mb-1.5 px-1">
              Estado de pago
            </span>
            <div className="grid grid-cols-3 gap-2">
              {OPCIONES_PAGO.map((opcion) => {
                const activo = estadoPago === opcion.valor;
                return (
                  <button
                    key={opcion.valor}
                    type="button"
                    onClick={() => setEstadoPago(opcion.valor)}
                    aria-pressed={activo}
                    className={`py-2.5 px-2 rounded-xl border text-xs font-bold transition-all active:scale-95 ${
                      activo
                        ? opcion.activo
                        : "bg-stone-50 border-stone-200 text-stone-500 hover:bg-stone-100"
                    }`}
                  >
                    {opcion.etiqueta}
                  </button>
                );
              })}
            </div>

            {estadoPago === "abonado" && (
              <div className="mt-2">
                <label
                  htmlFor="monto-abonado"
                  className="block text-[10px] font-bold text-amber-700 uppercase tracking-widest mb-1.5 px-1"
                >
                  Cuánto abonó
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-500 font-bold text-sm">
                    $
                  </span>
                  <input
                    id="monto-abonado"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder={
                      totalOrder > 0
                        ? `La mitad serían ${Math.round(totalOrder / 2).toLocaleString("es-CL")}`
                        : "Ej: 10000"
                    }
                    value={montoAbonado}
                    onChange={(e) =>
                      setMontoAbonado(e.target.value.replace(/\D/g, ""))
                    }
                    className="w-full pl-7 pr-3 py-2.5 bg-white border border-amber-300 rounded-lg text-stone-700 outline-none focus:border-amber-500 text-sm placeholder:text-stone-400 font-bold"
                  />
                </div>
                {totalOrder > 0 && (
                  <p className="text-[11px] mt-1.5 px-1 font-semibold">
                    {saldo > 0 ? (
                      <span className="text-rose-600">
                        Queda debiendo {formatCLP(saldo)}
                      </span>
                    ) : (
                      <span className="text-emerald-600">
                        Cubre el total — marcalo como Pagado
                      </span>
                    )}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Tipo de entrega */}
          <div>
            <span className="text-[10px] sm:text-xs text-stone-500 font-bold uppercase tracking-widest ml-1 mb-1.5 block">
              Entrega
            </span>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setDeliveryType("retiro")}
                className={`flex items-center justify-center gap-1.5 py-3 rounded-xl text-xs font-bold border transition-all ${
                  deliveryType === "retiro"
                    ? "bg-emerald-500/10 text-emerald-700 border-emerald-500/40 shadow-md shadow-emerald-200"
                    : "bg-stone-50 text-stone-500 border-stone-200 hover:border-stone-300"
                }`}
              >
                <Store size={14} />
                Retiro
              </button>
              <button
                type="button"
                onClick={() => setDeliveryType("delivery")}
                className={`flex items-center justify-center gap-1.5 py-3 rounded-xl text-xs font-bold border transition-all ${
                  deliveryType === "delivery"
                    ? "bg-milokira-lila/10 text-milokira-lila border-milokira-lila/40 shadow-md shadow-milokira-lila/20"
                    : "bg-stone-50 text-stone-500 border-stone-200 hover:border-stone-300"
                }`}
              >
                <Truck size={14} />
                Delivery
              </button>
              <button
                type="button"
                onClick={() => setDeliveryType("envio")}
                className={`flex items-center justify-center gap-1.5 py-3 rounded-xl text-xs font-bold border transition-all ${
                  deliveryType === "envio"
                    ? "bg-sky-500/10 text-sky-700 border-sky-500/40 shadow-md shadow-sky-200"
                    : "bg-stone-50 text-stone-500 border-stone-200 hover:border-stone-300"
                }`}
              >
                <Package size={14} />
                Envío
              </button>
            </div>
            {deliveryType === "delivery" && (
              <div className="mt-2 space-y-2">
                <input
                  type="number"
                  onWheel={bloquearRueda}
                  min="0"
                  placeholder="Costo de delivery"
                  className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-stone-700 outline-none focus:bg-white focus:border-milokira-lila text-xs sm:text-sm placeholder:text-stone-400"
                  value={deliveryFee || ""}
                  onChange={(e) => setDeliveryFee(Number(e.target.value) || 0)}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="relative">
                    <CalendarDays
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none"
                      size={14}
                    />
                    <select
                      value={deliveryDay}
                      onChange={(e) => setDeliveryDay(e.target.value)}
                      className="w-full pl-9 pr-3 py-3 bg-stone-50 border border-stone-200 rounded-xl text-stone-700 outline-none focus:bg-white focus:border-milokira-lila text-base appearance-none"
                    >
                      <option value="">Día...</option>
                      <option value="lunes">Lunes</option>
                      <option value="martes">Martes</option>
                      <option value="miercoles">Miércoles</option>
                      <option value="jueves">Jueves</option>
                      <option value="viernes">Viernes</option>
                      <option value="sabado">Sábado</option>
                      <option value="domingo">Domingo</option>
                    </select>
                  </div>
                  <select
                    value={sector}
                    onChange={(e) => setSector(e.target.value)}
                    className="w-full px-3 py-3 bg-stone-50 border border-stone-200 rounded-xl text-stone-700 outline-none focus:bg-white focus:border-milokira-lila text-base appearance-none"
                  >
                    <option value="">Sector...</option>
                    {SECTORES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                {sector === "Otro sector" && (
                  <input
                    value={sectorOtro}
                    onChange={(e) => setSectorOtro(e.target.value)}
                    placeholder="Escribe el sector"
                    className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-stone-700 outline-none focus:bg-white focus:border-milokira-lila text-xs sm:text-sm placeholder:text-stone-400"
                  />
                )}
                <div className="relative">
                  <MapPin className="absolute left-3 top-3 text-stone-400" size={14} />
                  <textarea
                    rows={2}
                    placeholder="Dirección de entrega"
                    className="w-full pl-9 pr-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-stone-700 outline-none focus:bg-white focus:border-milokira-lila text-xs sm:text-sm placeholder:text-stone-400 resize-none"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </div>
              </div>
            )}

            {deliveryType === "envio" && (
              <div className="mt-2 space-y-2">
                {/* RUT: el courier lo exige y se valida antes de guardar. */}
                <div className="relative">
                  <IdCard
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
                    size={14}
                  />
                  <input
                    placeholder="RUT del destinatario"
                    className={`w-full pl-9 pr-3 py-2.5 bg-stone-50 border rounded-xl text-stone-700 outline-none focus:bg-white text-xs sm:text-sm placeholder:text-stone-400 ${
                      envioRut && !validarRut(envioRut)
                        ? "border-rose-300 focus:border-rose-400"
                        : "border-stone-200 focus:border-sky-400"
                    }`}
                    value={envioRut}
                    onChange={(e) => setEnvioRut(e.target.value)}
                    onBlur={() =>
                      validarRut(envioRut) && setEnvioRut(formatearRut(envioRut))
                    }
                  />
                </div>
                {envioRut && !validarRut(envioRut) && (
                  <p className="text-[10px] font-bold text-rose-600 ml-1">
                    RUT inválido — revisa el dígito verificador.
                  </p>
                )}

                <div className="relative">
                  <Mail
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
                    size={14}
                  />
                  <input
                    type="email"
                    placeholder="Correo electrónico"
                    className="w-full pl-9 pr-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-stone-700 outline-none focus:bg-white focus:border-sky-400 text-xs sm:text-sm placeholder:text-stone-400"
                    value={envioEmail}
                    onChange={(e) => setEnvioEmail(e.target.value)}
                  />
                </div>

                {/* Dirección en tres partes, como la pide el courier. */}
                <div className="relative">
                  <MapPin className="absolute left-3 top-3 text-stone-400" size={14} />
                  <textarea
                    rows={2}
                    placeholder="Dirección (calle, número, depto)"
                    className="w-full pl-9 pr-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-stone-700 outline-none focus:bg-white focus:border-sky-400 text-xs sm:text-sm placeholder:text-stone-400 resize-none"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </div>

                {/* Región primero: acota la lista de comunas de abajo. */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    value={envioRegion}
                    onChange={(e) => {
                      setEnvioRegion(e.target.value);
                      // La comuna elegida ya no pertenece a la región nueva.
                      setEnvioComuna("");
                    }}
                    className="w-full px-3 py-3 bg-stone-50 border border-stone-200 rounded-xl text-stone-700 outline-none focus:bg-white focus:border-sky-400 text-base appearance-none"
                  >
                    <option value="">Región...</option>
                    {REGIONES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                  <select
                    value={envioComuna}
                    onChange={(e) => setEnvioComuna(e.target.value)}
                    disabled={!envioRegion}
                    className="w-full px-3 py-3 bg-stone-50 border border-stone-200 rounded-xl text-stone-700 outline-none focus:bg-white focus:border-sky-400 text-base appearance-none disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <option value="">
                      {envioRegion ? "Comuna..." : "Elige la región"}
                    </option>
                    {comunasDe(envioRegion).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Courier */}
                <div>
                  <span className="text-[10px] text-stone-500 font-bold uppercase tracking-widest ml-1 mb-1.5 block">
                    Courier
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {COURIERS.map((c) => (
                      <button
                        key={c.valor}
                        type="button"
                        onClick={() => setEnvioCourier(c.valor)}
                        className={`py-2.5 rounded-xl text-[11px] font-bold border transition-all ${
                          envioCourier === c.valor
                            ? "bg-sky-500/10 text-sky-700 border-sky-500/40 shadow-sm"
                            : "bg-stone-50 text-stone-500 border-stone-200 hover:border-stone-300"
                        }`}
                      >
                        {c.nombre}
                      </button>
                    ))}
                  </div>
                </div>

                <p className="text-[10px] text-stone-500 ml-1">
                  El envío lo paga el cliente al recibir: no suma al total.
                </p>
              </div>
            )}
          </div>

          {/* Teléfono */}
          <div>
            <span className="text-[10px] sm:text-xs text-stone-500 font-bold uppercase tracking-widest ml-1 mb-1.5 block">
              Teléfono (opcional)
            </span>
            <div className="relative">
              <Phone
                className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
                size={14}
              />
              <input
                type="tel"
                placeholder="+56 9 ..."
                className="w-full pl-9 pr-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-stone-700 outline-none focus:bg-white focus:border-amber-400 text-xs sm:text-sm placeholder:text-stone-400"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
          </div>

          {/* Notas */}
          <div>
            <span className="text-[10px] sm:text-xs text-stone-500 font-bold uppercase tracking-widest ml-1 mb-1.5 block">
              Notas (opcional)
            </span>
            <div className="relative">
              <StickyNote className="absolute left-3 top-3 text-stone-400" size={14} />
              <textarea
                rows={2}
                placeholder="Ej: portón verde, no tocar timbre..."
                className="w-full pl-9 pr-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-stone-700 outline-none focus:bg-white focus:border-amber-400 text-xs sm:text-sm placeholder:text-stone-400 resize-none"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

        </div>

        {/* Totales + acciones */}
        <div
          className="relative z-10 shrink-0 border-t border-stone-100 bg-white/90 backdrop-blur-xl px-5 sm:px-7 py-4 space-y-3"
          style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
        >
          <div className="space-y-1">
            {deliveryType === "delivery" && deliveryFee > 0 && (
              <>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-stone-500">Subtotal</span>
                  <span className="text-stone-700 font-mono">
                    {formatCLP(subtotalOrder)}
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-stone-500">
                    Delivery
                    <span className="ml-1 text-[9px] font-black uppercase tracking-wider text-purple-700">
                      (compañero)
                    </span>
                  </span>
                  <span className="text-purple-700 font-mono">
                    {formatCLP(deliveryFee)}
                  </span>
                </div>
              </>
            )}
            {/* Reparto interno: no altera el total que paga el cliente. */}
            {hayCompanero && (
              <>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-stone-500">Para el vivero</span>
                  <span className="text-emerald-700 font-mono font-bold">
                    {formatCLP(totalVivero)}
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-stone-500">Cobra el compañero</span>
                  <span className="text-purple-700 font-mono font-bold">
                    {formatCLP(totalCompanero)}
                  </span>
                </div>
              </>
            )}
            <div className="flex justify-between items-baseline pt-1">
              <span className="text-stone-500 font-bold text-sm uppercase tracking-wide">
                Total
              </span>
              <span className="text-2xl sm:text-3xl font-black bg-linear-to-r from-amber-500 to-amber-600 bg-clip-text text-transparent">
                {formatCLP(totalOrder)}
              </span>
            </div>
          </div>
          <button
            onClick={handleSaveOrder}
            disabled={isSaving || cart.length === 0 || !customer}
            className="w-full py-3.5 bg-linear-to-r from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600 text-white font-black rounded-xl text-sm tracking-wide shadow-lg shadow-emerald-400/40 disabled:opacity-40 disabled:cursor-not-allowed transition-all active:scale-[0.98] flex items-center justify-center gap-2"
          >
            {isSaving ? (
              "Guardando..."
            ) : (
              <>
                <Check size={18} strokeWidth={3} />
                {editingOrder ? "Guardar cambios" : "Confirmar pedido"}
              </>
            )}
          </button>
        </div>
      </div>
    </Modal>
  );
}
