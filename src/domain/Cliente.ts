import { CIUDADES, Ciudad, ErrorDominio, generarId } from "./comunes";

export type TipoCliente = "NATURAL" | "JURIDICA";
export type EstadoKYC = "PENDIENTE" | "VERIFICADO" | "RECHAZADO";
export type NivelRiesgoKYC = "BAJO" | "MEDIO" | "ALTO";

export interface KYC {
  estado: EstadoKYC;
  nivelRiesgo: NivelRiesgoKYC;
  actividadEconomica: string;
  origenFondos: string;
  esPEP: boolean; // Persona expuesta políticamente
  fechaVerificacion?: Date;
}

export interface DatosCliente {
  tipo: TipoCliente;
  documento: string;
  nombre: string;
  ciudad: Ciudad;
  email: string;
  telefono: string;
  ingresosMensuales: number;
  actividadEconomica: string;
  origenFondos: string;
  esPEP?: boolean;
}

export class Cliente {
  private constructor(
    public readonly id: string,
    public readonly tipo: TipoCliente,
    public readonly documento: string,
    public nombre: string,
    public ciudad: Ciudad,
    public email: string,
    public telefono: string,
    public ingresosMensuales: number,
    public kyc: KYC,
    public readonly fechaRegistro: Date,
  ) {}

  static registrar(datos: DatosCliente, fecha: Date): Cliente {
    if (!datos.nombre?.trim()) throw new ErrorDominio("El nombre es obligatorio", "DATO_INVALIDO");
    if (!/^\d{6,12}(-\d)?$/.test(datos.documento ?? "")) {
      throw new ErrorDominio("Documento inválido (cédula 6-12 dígitos o NIT con dígito de verificación)", "DATO_INVALIDO");
    }
    if (datos.tipo === "JURIDICA" && !datos.documento.includes("-")) {
      throw new ErrorDominio("Una persona jurídica debe registrarse con NIT (ej. 900123456-7)", "DATO_INVALIDO");
    }
    if (!CIUDADES.includes(datos.ciudad)) throw new ErrorDominio("Ciudad no atendida por el banco", "DATO_INVALIDO");
    if (!Number.isFinite(datos.ingresosMensuales) || datos.ingresosMensuales < 0) {
      throw new ErrorDominio("Ingresos mensuales inválidos", "DATO_INVALIDO");
    }
    const kyc = Cliente.evaluarKYC(datos, fecha);
    return new Cliente(
      generarId(datos.tipo === "NATURAL" ? "CLI" : "EMP"),
      datos.tipo,
      datos.documento,
      datos.nombre.trim(),
      datos.ciudad,
      datos.email,
      datos.telefono,
      datos.ingresosMensuales,
      kyc,
      fecha,
    );
  }

  /** Regla KYC simplificada: sin origen de fondos queda pendiente; PEP o actividad sensible eleva el riesgo. */
  private static evaluarKYC(datos: DatosCliente, fecha: Date): KYC {
    const sensibles = ["casa de cambio", "criptoactivos", "juegos de azar", "joyería"];
    const actividadSensible = sensibles.some((s) => datos.actividadEconomica.toLowerCase().includes(s));
    const nivelRiesgo: NivelRiesgoKYC = datos.esPEP || actividadSensible ? "ALTO" : datos.tipo === "JURIDICA" ? "MEDIO" : "BAJO";
    const completo = datos.origenFondos.trim().length > 0 && datos.actividadEconomica.trim().length > 0;
    return {
      estado: completo ? "VERIFICADO" : "PENDIENTE",
      nivelRiesgo,
      actividadEconomica: datos.actividadEconomica,
      origenFondos: datos.origenFondos,
      esPEP: !!datos.esPEP,
      fechaVerificacion: completo ? fecha : undefined,
    };
  }

  get kycVerificado(): boolean {
    return this.kyc.estado === "VERIFICADO";
  }

  asegurarKYCVerificado(): void {
    if (!this.kycVerificado) {
      throw new ErrorDominio(`El cliente ${this.nombre} no tiene KYC verificado`, "KYC_PENDIENTE");
    }
  }
}
