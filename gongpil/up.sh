# 받은 공고 파일이 바뀌었으면 올린다
set -e
git config user.name 'github-actions[bot]'
git config user.email '41898282+github-actions[bot]@users.noreply.github.com'
git add docs/gongpil/jobs1.json
git diff --cached --quiet && exit 0
git commit -q -m "공기업 채용 일정: $(TZ=Asia/Seoul date '+%F %H시')"
git pull -q --rebase origin master
git push -q
