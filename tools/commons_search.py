import json, sys, urllib.request, urllib.parse
UA = "flower-quiz-builder/0.1 (https://github.com/; personal quiz app)"
for q in sys.argv[1:]:
    url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({"action":"query","list":"search","srsearch":q+" filetype:bitmap","srnamespace":6,"srlimit":8,"format":"json"})
    d = json.load(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA})))
    print("==", q); [print("  ", x["title"]) for x in d["query"]["search"]]
