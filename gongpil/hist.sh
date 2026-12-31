# 하루 한 번: 채용 기록(gongpil-data 가지의 hist.json.gz)을 이어 쌓고 통계를 다시 낸다
set -e
git fetch -q --depth 1 origin gongpil-data && git show FETCH_HEAD:hist.json.gz > /tmp/hist.json.gz || echo '기록이 없어 처음부터 만들어요'
node gongpil/hist.mjs /tmp/hist.json.gz 260
node gongpil/stat.mjs /tmp/hist.json.gz gongpil/units.json docs/gongpil/stat1.json
# 기록은 지난 것을 남기지 않고 한 벌만 둔다(저장소가 커지지 않게)
rm -rf /tmp/hd && mkdir /tmp/hd && cp /tmp/hist.json.gz /tmp/hd/ && cat > /tmp/hd/README.md <<'R'
공공기관 채용 기록. gongpil/hist.mjs 가 날마다 만든다. 자료: 재정경제부 공공기관 채용정보(공공데이터포털 15125273), 잡알리오
R
U=$(git remote get-url origin); H=$(git config --get-regexp '^http\..*extraheader$' | head -1 | cut -d' ' -f2- || true)
cd /tmp/hd && git init -q -b gongpil-data && git config user.name 'github-actions[bot]' && git config user.email '41898282+github-actions[bot]@users.noreply.github.com' && git add -A && git commit -q -m "채용 기록 $(TZ=Asia/Seoul date +%F)"
git -c "http.https://github.com/.extraheader=$H" push -q -f "$U" gongpil-data
