import sqlite3
import hashlib
import bcrypt
import os
import base64

def hash_passwords():
    conn = sqlite3.connect('users_realistic.db')
    cursor = conn.cursor()
    
    cursor.execute("ALTER TABLE users ADD COLUMN md5_hash TEXT")
    cursor.execute("ALTER TABLE users ADD COLUMN sha256_hash TEXT")
    cursor.execute("ALTER TABLE users ADD COLUMN bcrypt_hash TEXT")
    
    cursor.execute("SELECT id, password FROM users")
    users = cursor.fetchall()
    
    for user_id, plaintext in users:
        md5 = hashlib.md5(plaintext.encode()).hexdigest()
        
        sha256 = hashlib.sha256(plaintext.encode()).hexdigest()
        
        bcrypt_hash = bcrypt.hashpw(plaintext.encode(), bcrypt.gensalt()).decode()
        
        cursor.execute("""
            UPDATE users 
            SET md5_hash = ?, sha256_hash = ?, bcrypt_hash = ?
            WHERE id = ?
        """, (md5, sha256, bcrypt_hash, user_id))
    
    conn.commit()
    conn.close()

hash_passwords()

PEPPER = b'secret-pepper-value'

def hash_passwords_with_salt_and_pepper():
    conn = sqlite3.connect('users_realistic.db')
    cursor = conn.cursor()

    try:
        cursor.execute("ALTER TABLE users ADD COLUMN salt TEXT")
        cursor.execute("ALTER TABLE users ADD COLUMN peppered_bcrypt_hash TEXT")
    except sqlite3.OperationalError:
        pass

    cursor.execute("SELECT id, password FROM users")
    users = cursor.fetchall()

    for user_id, password in users:
        salt = os.urandom(16)
        salt_b64 = base64.b64encode(salt).decode()

        combined = password.encode() + salt + PEPPER

        peppered_bcrypt_hash = bcrypt.hashpw(combined, bcrypt.gensalt()).decode()

        cursor.execute("""
            UPDATE users 
            SET salt = ?, peppered_bcrypt_hash = ?
            WHERE id = ?
        """, (salt_b64, peppered_bcrypt_hash, user_id))

    conn.commit()
    conn.close()

hash_passwords_with_salt_and_pepper()


def show_first_five_with_peppered():
    conn = sqlite3.connect('users_realistic.db')
    cursor = conn.cursor()

    print("\nFirst 5 rows (with salt & peppered hash):")
    cursor.execute("SELECT id, username, salt, peppered_bcrypt_hash FROM users LIMIT 5")
    rows = cursor.fetchall()
    for row in rows:
        print(row)

    conn.close()

show_first_five_with_peppered()

def verify_login(username, input_password):
    conn = sqlite3.connect('users_realistic.db')
    cursor = conn.cursor()

    cursor.execute("SELECT salt, peppered_bcrypt_hash FROM users WHERE username = ?", (username,))
    result = cursor.fetchone()
    conn.close()

    if not result:
        return False

    salt_b64, stored_hash = result
    salt = base64.b64decode(salt_b64)

    combined = input_password.encode() + salt + PEPPER

    return bcrypt.checkpw(combined, stored_hash.encode())


if verify_login("sara.smith47", "passwor"):
    print("Login successful")
else:
    print("Login failed")

if verify_login("sara.smith47", "password"):
    print("Login successful")
else:
    print("Login failed")



def show_first_five():
    conn = sqlite3.connect('./users_realistic.db')
    cursor = conn.cursor()
    cursor.execute("PRAGMA table_info(users)")
    schema = cursor.fetchall()
    print("Schema:")
    for col in schema:
        print(col)
    
    print("\nFirst 5 rows:")
    cursor.execute("SELECT id, username, password, md5_hash, sha256_hash, bcrypt_hash FROM users LIMIT 5")
    rows = cursor.fetchall()
    for row in rows:
        print(row)
    
    conn.close()

show_first_five()

def export_md5_hashes():
    conn = sqlite3.connect('./users_realistic.db')
    cursor = conn.cursor()
    cursor.execute("SELECT username, md5_hash FROM users")
    users = cursor.fetchall()

    with open("md5_hashes.txt", "w") as f:
        for username, md5 in users:
            if md5:
                f.write(f"{md5}\n")

    conn.close()

export_md5_hashes()

def export_sha256_hashes():
    conn = sqlite3.connect('./users_realistic.db')
    cursor = conn.cursor()
    cursor.execute("SELECT sha256_hash FROM users")
    hashes = cursor.fetchall()

    with open("sha256_hashes.txt", "w") as f:
        for (sha256,) in hashes:
            if sha256:
                f.write(f"{sha256}\n")

    conn.close()

export_sha256_hashes()

def export_bcrypt_hashes():
    conn = sqlite3.connect('./users_realistic.db')
    cursor = conn.cursor()
    cursor.execute("SELECT bcrypt_hash FROM users")
    hashes = cursor.fetchall()

    with open("bcrypt_hashes.txt", "w") as f:
        for (bcrypt_hash,) in hashes:
            if bcrypt_hash:
                f.write(f"{bcrypt_hash}\n")

    conn.close()

export_bcrypt_hashes()

def verify_sha512(plaintext, stored_hash):
    hash_object = hashlib.sha512(plaintext.encode())
    return hash_object.hexdigest() == stored_hash

def verify_sha256(plaintext, stored_hash):
    hash_object = hashlib.sha256(plaintext.encode())
    return hash_object.hexdigest() == stored_hash

stored_hash = "964172e061eb8c471ba8bedc2208828013b377fe4bf125bd42f935bc46cc4b2e15ea3853b2d5a814bc5ae1ca09caea6d85426f0d4fb13b02b8b7e908d347e187"
password = "qwerty!"

print(verify_sha512(password, stored_hash))

import bcrypt

def verify_bcrypt(plaintext, stored_hash):
    return bcrypt.checkpw(plaintext.encode(), stored_hash.encode())

stored_hash = "$2b$12$Pu5rEhrfRb41Ny5Iby4IJuvjGUU4VQG2i2kT4zCC53KNA3/CzFA7W"
password = "password123"

print(verify_bcrypt(password, stored_hash))


stored_hash = "8c6976e5b5410415bde908bd4dee15dfb167a9c873fc4bb8a81f6f2ab448a918"
password = "admin"

print(verify_sha256(password, stored_hash))


stored_hash = "c7ad44cbad762a5da0a452f9e854fdc1e0e7a52a38015f23f3eab1d80b931dd472634dfac71cd34ebc35d16ab7fb8a90c81f975113d6c7538dc69dd8de9077ec"
password = "admin"

print(verify_sha512(password, stored_hash))

stored_hash = "5426d2ca50f244fb43fe9eafc82da08f33f3b4f8d9140802bd0102e780b629d6"
password = "330"

print(verify_sha256(password, stored_hash))
