-- Portal 8ª GRE — IDEB v0.8.5
-- Corrige a grafia Luiz Ubiraci -> Luiz Ubiarci sem alterar notas.

update public.ideb_resultados
set escola_nome = 'CETI Luiz Ubiarci de Carvalho'
where upper(unaccent(escola_nome)) = 'CETI LUIZ UBIRACI DE CARVALHO'
  and not exists (
    select 1
    from public.ideb_resultados x
    where upper(unaccent(x.escola_nome)) = 'CETI LUIZ UBIARCI DE CARVALHO'
      and x.etapa = ideb_resultados.etapa
      and x.ano = ideb_resultados.ano
  );

-- Se já existir o nome correto e também um registro antigo duplicado,
-- NÃO apaga nada automaticamente para preservar a composição da GRE.
-- O Portal v0.8.5 passa a exibir "CETI Luiz Ubiarci de Carvalho" em qualquer caso.
