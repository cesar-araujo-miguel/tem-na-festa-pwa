package com.temnafesta.application.usecase;

import com.temnafesta.domain.ports.out.repository.PedidoRepositoryPort;
import com.temnafesta.domain.vo.StatusProducaoEnum;

import java.util.LinkedHashMap;
import java.util.Map;

public class ContarPorStatusUseCase {

    private final PedidoRepositoryPort pedidoRepository;

    public ContarPorStatusUseCase(PedidoRepositoryPort pedidoRepository) {
        this.pedidoRepository = pedidoRepository;
    }

    public Map<String, Long> executar() {
        Map<String, Long> resumo = new LinkedHashMap<>();

        for (StatusProducaoEnum status : StatusProducaoEnum.values()) {
            resumo.put(status.name(), pedidoRepository.contarPorStatus(status));
        }

        resumo.put("PAGAMENTOS_PENDENTES", pedidoRepository.contarPedidosComPagamentoPendente());
        return resumo;
    }
}
