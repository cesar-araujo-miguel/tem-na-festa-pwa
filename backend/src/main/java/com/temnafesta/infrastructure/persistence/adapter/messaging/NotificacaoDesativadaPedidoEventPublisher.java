package com.temnafesta.infrastructure.persistence.adapter.messaging;

import com.temnafesta.domain.model.Cliente;
import com.temnafesta.domain.model.Pedido;
import com.temnafesta.domain.ports.out.PedidoEventPublisherPort;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * O envio de WhatsApp (RabbitMQ + microsserviço de mensageria) foi retirado
 * desta versão. A porta continua no domínio para que uma integração futura
 * entre aqui sem mexer nos casos de uso; por enquanto só registra no log.
 */
@Component
public class NotificacaoDesativadaPedidoEventPublisher implements PedidoEventPublisherPort {

    private static final Logger LOGGER = LoggerFactory.getLogger(NotificacaoDesativadaPedidoEventPublisher.class);

    @Override
    public void publicarNotificacao(Pedido pedido, Cliente cliente) {
        LOGGER.debug("Notificação do pedido {} não enviada: mensageria desativada.",
                pedido != null ? pedido.getId() : null);
    }
}
