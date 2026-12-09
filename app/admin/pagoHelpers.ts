/**
 * Estado de pago de un pedido.
 *
 * Antes esto vivía suelto en las notas ("pagó la mitad", "debe 8000"), así
 * que no se podía sumar ni filtrar. Acá es un campo con tres estados y, en
 * el caso del abono, el monto que ya entró.
 */

export type EstadoPago = "pagado" | "abonado" | "por_pagar";

export const ESTADO_PAGO_POR_DEFECTO: EstadoPago = "por_pagar";

export type PedidoConPago = {
  /** Pedidos cargados antes de que existiera el campo no lo traen. */
  estado_pago?: EstadoPago;
  monto_abonado?: number;
  total_amount?: number;
};

/**
 * Los pedidos viejos no tienen `estado_pago`. Se asumen por pagar: es el
 * estado que obliga a mirarlos, y es preferible revisar de más que dar por
 * cobrado algo que no entró.
 */
export const estadoDePago = (pedido: PedidoConPago): EstadoPago =>
  pedido.estado_pago ?? ESTADO_PAGO_POR_DEFECTO;

/** Lo que ya entró por este pedido. */
export const montoPagado = (pedido: PedidoConPago): number => {
  const total = Math.max(0, Number(pedido.total_amount) || 0);
  switch (estadoDePago(pedido)) {
    case "pagado":
      return total;
    case "abonado": {
      const abono = Math.max(0, Number(pedido.monto_abonado) || 0);
      // Un abono no puede superar el total: si el pedido se editó a la baja
      // después de abonar, el pedido está pagado, no sobrepagado.
      return Math.min(abono, total);
    }
    default:
      return 0;
  }
};

/** Lo que falta cobrar. Nunca negativo. */
export const saldoPendiente = (pedido: PedidoConPago): number =>
  Math.max(0, (Math.max(0, Number(pedido.total_amount) || 0)) - montoPagado(pedido));

/**
 * Un abono que cubre todo el pedido es un pedido pagado. Sirve para no
 * dejar marcado como "abonado" algo que ya está al día.
 */
export const estaSaldado = (pedido: PedidoConPago): boolean =>
  saldoPendiente(pedido) === 0;

/** Suma lo que falta cobrar de un conjunto de pedidos. */
export const totalPorCobrar = (pedidos: readonly PedidoConPago[]): number =>
  pedidos.reduce((suma, p) => suma + saldoPendiente(p), 0);

/** Suma lo que ya entró de un conjunto de pedidos. */
export const totalCobrado = (pedidos: readonly PedidoConPago[]): number =>
  pedidos.reduce((suma, p) => suma + montoPagado(p), 0);

type Estilo = { etiqueta: string; clases: string; punto: string };

/**
 * Colores de los distintivos: emerald para lo que entró, amber para lo que
 * está a medias, rose para lo que se debe. Van sobre las tarjetas claras de
 * la lista de pedidos, por eso el fondo es sólido y no una transparencia.
 */
export const ESTILO_PAGO: Record<EstadoPago, Estilo> = {
  pagado: {
    etiqueta: "Pagado",
    clases: "bg-emerald-100 text-emerald-700 border-emerald-300",
    punto: "bg-emerald-500",
  },
  abonado: {
    etiqueta: "Abonado",
    clases: "bg-amber-100 text-amber-700 border-amber-300",
    punto: "bg-amber-500",
  },
  por_pagar: {
    etiqueta: "Por pagar",
    clases: "bg-rose-100 text-rose-700 border-rose-300",
    punto: "bg-rose-500",
  },
};

export const estiloDePago = (pedido: PedidoConPago): Estilo =>
  ESTILO_PAGO[estadoDePago(pedido)];
