#!/bin/sh
set -eu
bin=./build/telemetry
dir=$(mktemp -d)
csv="$dir/metrics.csv"
pid=
cleanup() {
    if [ -n "$pid" ]; then
        kill -TERM "$pid" 2>/dev/null || :
        wait "$pid" 2>/dev/null || :
    fi
    rm -f "$csv" "$dir/live.csv" "$dir/other.csv"
    rmdir "$dir"
}
trap cleanup EXIT
trap 'exit 1' INT TERM

"$bin" --output "$csv" --interval-ms 20 --count 3
"$bin" --output "$csv" --interval-ms 20 --count 2
awk -F, '
    NR == 1 { if ($0 != "unix_ms,uptime_s,load_1m,temp_c,expirations") exit 1; next }
    NF != 5 || $1 !~ /^[0-9]+$/ || $2 !~ /^[0-9]+[.][0-9]+$/ || $3 !~ /^[0-9]+[.][0-9]+$/ { exit 1 }
    $4 != "" && $4 !~ /^-?[0-9]+[.][0-9]+$/ { exit 1 }
    $5 !~ /^[1-9][0-9]*$/ || $2 < prev { exit 1 }
    { prev = $2 }
    END { if (NR != 6) exit 1 }
' "$csv"

if "$bin" --output "$csv" --count 1 --interval-ms 0 2>/dev/null; then exit 1; fi
printf 'untouched\n' > "$dir/other.csv"
if "$bin" --output "$dir/other.csv" --count 1 --interval-ms 10 2>/dev/null; then exit 1; fi
test "$(cat "$dir/other.csv")" = untouched

"$bin" --output "$dir/live.csv" --interval-ms 20 &
pid=$!
i=0
until [ -f "$dir/live.csv" ] && [ "$(wc -l < "$dir/live.csv")" -ge 2 ]; do
    i=$((i + 1))
    test "$i" -lt 100
    sleep 0.05
done
if "$bin" --output "$dir/live.csv" --count 1 --interval-ms 10 2>/dev/null; then exit 1; fi
kill -TERM "$pid"
wait "$pid"
pid=
echo "PASS: sampling, CSV append, validation, writer lock, SIGTERM"
