package com.temnafesta.presentation.service;

import com.temnafesta.application.usecase.ListarPedidosUseCase;
import com.temnafesta.domain.model.Pedido;
import com.temnafesta.domain.vo.StatusProducaoEnum;
import com.temnafesta.presentation.dto.PedidoResponseDto;
import com.temnafesta.presentation.mapper.PedidoPresentationMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * Consultas dos cartões (KPIs) da página inicial: só o total interessa,
 * por isso cada consulta pede uma página de um item.
 */
@Service
@RequiredArgsConstructor
public class PedidoKpiService {

    private final ListarPedidosUseCase listarPedidosUseCase;
    private final PedidoPresentationMapper mapper;

    public Page<PedidoResponseDto> atrasados() {
        return consultar(null, false, true);
    }

    public Page<PedidoResponseDto> entreguesComPagamentoPendente() {
        return consultar(List.of(StatusProducaoEnum.ENTREGUE), true, false);
    }

    private Page<PedidoResponseDto> consultar(
            List<StatusProducaoEnum> status,
            boolean pagamentoPendente,
            boolean atrasados
    ) {
        Page<Pedido> pagina = listarPedidosUseCase.executarComFiltros(
                null,
                status,
                null,
                pagamentoPendente,
                false,
                atrasados,
                PageRequest.of(0, 1)
        );
        return pagina.map(mapper::toResponse);
    }
}
