# Salted MD5 cracking

Follow-up to Practical 1: recovering the salted MD5 hash in `crack.txt`
(salt `Meow`, see `hash_salted.txt`) with hashcat.

- `try_salts.sh` builds append-salt and prepend-salt candidate lists from
  `/tmp/combined_wordlist.txt` and runs hashcat (raw MD5) against `crack.txt`.
- `catlist.txt` is a cat-species wordlist used as candidates.

The combined wordlist was built from [SecLists](https://github.com/danielmiessler/SecLists)
(`Passwords/Books`); it is not included here. The commented-out lines at the top
of `try_salts.sh` show how it was generated.
