-- Fungsi lama menerima harga dari klien; semua trade sekarang lewat rift_market_buy / rift_market_sell.
revoke execute on function public.rift_buy(text, text, numeric, numeric, numeric, numeric, text) from public, anon, authenticated;
revoke execute on function public.rift_sell(text, numeric, numeric, numeric, numeric, text) from public, anon, authenticated;
