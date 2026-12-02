import { Cliente, DatosCliente } from "@/domain/Cliente";
import { Actor } from "@/domain/Usuario";
import { CasoDeUsoBase, ErrorAplicacion } from "../comunes/CasoDeUsoBase";

/** UC-001 Registrar cliente con KYC. */
export class RegistrarCliente extends CasoDeUsoBase {
  async ejecutar(datos: DatosCliente, actor: Actor): Promise<Cliente> {
    return this.auditado(actor, "UC-001 RegistrarCliente", "Cliente", async () => {
      if (await this.d.core.buscarClientePorDocumento(datos.documento)) {
        throw new ErrorAplicacion(`Ya existe un cliente con documento ${datos.documento}`, "DUPLICADO");
      }
      const cliente = Cliente.registrar(datos, this.ahora());
      await this.d.core.guardarCliente(cliente);
      await this.d.cloud.guardarDocumento(cliente.id, `kyc-${cliente.documento}.json`, "FORMULARIO_KYC", JSON.stringify(cliente.kyc));
      await this.registrarEnErp("ALTA_CLIENTE", cliente.id, cliente, 0, actor);
      await this.publicar("cliente.registrado", cliente, actor, { tipo: cliente.tipo, kyc: cliente.kyc.estado, riesgo: cliente.kyc.nivelRiesgo });
      return { resultado: cliente, entidadId: cliente.id, detalle: `${cliente.tipo} ${cliente.nombre} (${cliente.ciudad}) KYC ${cliente.kyc.estado}/${cliente.kyc.nivelRiesgo}` };
    });
  }
}
