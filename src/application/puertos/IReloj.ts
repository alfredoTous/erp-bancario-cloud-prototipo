export interface IReloj {
  ahora(): Date;
  /** Avanza la fecha de negocio (cierres diarios simulados). */
  avanzarDias(dias: number): void;
  /** Días que la fecha de negocio va por delante del reloj real. */
  diasAdelantados(): number;
}
