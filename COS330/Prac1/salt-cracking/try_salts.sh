# find ../SecLists/Passwords/Books/greatest_books_of_all_time_uppercase.txt -type f -print0 \
#   | xargs -0 cat \
#   > ./tmp/combined_wordlist.txt

# awk 'length && !seen[$0]++' ./tmp/combined_wordlist.txt > ./tmp/combined_wordlist.uniq.txt
# mv ./tmp/combined_wordlist.uniq.txt /tmp/combined_wordlist.txt

# # 3) Use with John
# /snap/bin/john --wordlist=./tmp/combined_wordlist.txt --format=raw-md5 crack.txt

# # 4) Use with Hashcat
# hashcat -m 0 -a 0 crack.txt ./tmp/combined_wordlist.txt --status --status-timer=10

# for S in Meow meow MEOW; do
#   printf '%s:%s\n' ab02a855dcf81de49648c834bd6056cf "$S" > hash_salted.txt
#   echo "== Testing salt: $S (modes 10,20,30) =="
#   hashcat -m 10 -a 0 hash_salted.txt /tmp/combined_wordlist.txt --status --status-timer=5 || true
#   hashcat -m 20 -a 0 hash_salted.txt /tmp/combined_wordlist.txt --status --status-timer=5 || true
#   hashcat -m 30 -a 0 hash_salted.txt /tmp/combined_wordlist.txt --status --status-timer=5 || true
#   echo "Showing any results for salt $S:"
#   hashcat --show -m 10 hash_salted.txt || true
#   hashcat --show -m 20 hash_salted.txt || true
#   hashcat --show -m 30 hash_salted.txt || true
# done

# append-salt list
awk -v s="Meow" 'length{print $0 s}' /tmp/combined_wordlist.txt > /tmp/candidates_append_Meow.txt
# prepend-salt list
awk -v s="Meow" 'length{print s $0}' /tmp/combined_wordlist.txt > /tmp/candidates_prepend_Meow.txt

# run hashcat (raw MD5) on generated candidate lists
hashcat -m 0 -a 0 crack.txt /tmp/candidates_append_Meow.txt --status --status-timer=5 || true
hashcat -m 0 -a 0 crack.txt /tmp/candidates_prepend_Meow.txt --status --status-timer=5 || true

# show any results
hashcat --show -m 0 crack.txt || true

