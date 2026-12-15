"""Produce a self-contained training room for offline testing."""
from pathlib import Path
import re,sys
root=Path(__file__).parent
read=lambda n:(root/n).read_text()
js="\n".join(re.sub(r"^import .*?;","",read(f),flags=re.M).replace("export ","") for f in ("../supabase/functions/_shared/trademania.mjs","rehearsal.mjs","ui.mjs"))
html=read("index.html").replace('<link rel="stylesheet" href="/trademania/market.css">','<style>'+read("market.css")+'</style>').replace('<script type="module" src="/trademania/site.mjs"></script>','<script type="module">\n'+js+'\nstart(null);</script>')
Path(sys.argv[1]).write_text(html)
