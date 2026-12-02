-- Portal 8ª GRE — IDEB v0.8.6
-- Correção definitiva: CETI Luiz Ubiarci de Carvalho
-- E padronização da grafia antiga "Ubiraci".

begin;

-- Se existir somente a grafia antiga em determinado ano/etapa,
-- renomeia para a grafia correta do relatório.
update public.ideb_resultados r
set escola_nome = 'CETI Luiz Ubiarci de Carvalho'
where lower(trim(r.escola_nome)) = lower('CETI Luiz Ubiraci de Carvalho')
  and not exists (
    select 1
    from public.ideb_resultados x
    where lower(trim(x.escola_nome)) = lower('CETI Luiz Ubiarci de Carvalho')
      and x.etapa = r.etapa
      and x.ano = r.ano
  );

-- Se por algum motivo existirem as duas grafias para o mesmo ano/etapa,
-- preserva o registro correto, transfere a seleção da composição quando necessário
-- e remove apenas o registro duplicado da grafia antiga.
do $$
declare
  b record;
  correto_id uuid;
begin
  for b in
    select *
    from public.ideb_resultados
    where lower(trim(escola_nome)) = lower('CETI Luiz Ubiraci de Carvalho')
  loop
    select id into correto_id
    from public.ideb_resultados
    where lower(trim(escola_nome)) = lower('CETI Luiz Ubiarci de Carvalho')
      and etapa = b.etapa
      and ano = b.ano
    limit 1;

    if correto_id is not null then
      insert into public.ideb_composicao_gre (resultado_id, incluida, updated_by, updated_at)
      select correto_id, c.incluida, c.updated_by, c.updated_at
      from public.ideb_composicao_gre c
      where c.resultado_id = b.id
      on conflict (resultado_id) do nothing;

      delete from public.ideb_resultados where id = b.id;
    end if;
  end loop;
end $$;

-- Garante os dados do relatório do CETI Luiz Ubiarci de Carvalho.
insert into public.ideb_resultados
  (escola_nome, municipio, etapa, ano, ideb, aprendizado, fluxo, portugues, matematica, origem)
values
  ('CETI Luiz Ubiarci de Carvalho','Isaías Coelho','Ensino Médio',2017,3.6,null,null,null,null,'Gráfico de evolução do relatório IDEB 2025'),
  ('CETI Luiz Ubiarci de Carvalho','Isaías Coelho','Ensino Médio',2019,3.0,null,null,null,null,'Gráfico de evolução do relatório IDEB 2025'),
  ('CETI Luiz Ubiarci de Carvalho','Isaías Coelho','Ensino Médio',2023,3.9,null,null,null,null,'Gráfico de evolução do relatório IDEB 2025'),
  ('CETI Luiz Ubiarci de Carvalho','Isaías Coelho','Ensino Médio',2025,4.3,4.330,1.00,265.04,261.70,'Painel do relatório IDEB 2025')
on conflict (escola_nome, etapa, ano)
do update set
  municipio = excluded.municipio,
  ideb = excluded.ideb,
  aprendizado = excluded.aprendizado,
  fluxo = excluded.fluxo,
  portugues = excluded.portugues,
  matematica = excluded.matematica,
  origem = excluded.origem;

-- Se algum desses resultados ainda não tiver registro de composição,
-- cria o controle sem alterar seleções já existentes.
insert into public.ideb_composicao_gre (resultado_id, incluida)
select r.id, true
from public.ideb_resultados r
left join public.ideb_composicao_gre c on c.resultado_id = r.id
where r.escola_nome = 'CETI Luiz Ubiarci de Carvalho'
  and r.etapa = 'Ensino Médio'
  and c.resultado_id is null;

commit;
