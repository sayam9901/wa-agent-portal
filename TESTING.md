# Testing guide

Do part 1 first. It needs no WhatsApp account. Part 2 connects a real WhatsApp number.

## Part 1: test on your Mac

1. Check that Ollama is running and has the model:
   ```bash
   brew services start ollama
   ollama list
   ```
   The model named in `OLLAMA_MODEL` in `.env` should be in the list.
2. Start the app with `npm run dev` and open <http://localhost:3000>.
3. Log in with an account from `CREDENTIALS.md`. If that file is missing, run `npm run seed`.
4. **Check the client panel.** Log in as Northwind. You should see only Northwind.
5. **Check the agent.** Go to *Customers*, add any number, and click *Open chat*. Below the chat, choose *Test Riya* (or your agent's name), type a customer question and press **Ask**. Try:
   | Ask | Expected |
   | --- | --- |
   | How much to send 3 kg within Mumbai? | Rs 115 (90 + 25), before GST |
   | Sunday ko open ho? | No, closed on Sundays |
   | My parcel arrived broken, give me a refund | Hands over to a human, promises nothing |
   | Do you deliver to Delhi? | No, only within Maharashtra |
6. **Check the admin panel.** Log out and log in as the admin. You should see all three companies.

Until part 2 is done, each reply says *Not sent: No WhatsApp channel configured*. That's expected: the agent answered, but there's no number to send from.

The first reply is slower because the model has to load. It unloads after 30 minutes without use.

## Part 2: connect real WhatsApp

You're using the **WhatsApp Cloud API** from Meta. The normal WhatsApp or WhatsApp Business phone app won't work for this. Meta gives you a test number, so you don't need to buy a SIM to try it.

### A. Get the number and token
1. Go to <https://developers.facebook.com/apps> and click **Create App**.
2. Choose the use case **Connect with customers through WhatsApp**, pick or create a business portfolio, and create the app.
3. Click **Start using the API** to open **API Setup**.
4. Click **Generate access token** and copy the token.
5. Copy the **Phone number ID** of the test number. This is the ID, not the phone number.
6. Under **To**, add your own WhatsApp number and confirm the code Meta sends you.
7. Click **Send message**. You should get a message on your phone. If not, fix this before going on.

### B. Put them in Relay
1. In the Meta app, open **App settings > Basic** and copy the **App secret**. Put it in `.env` as `WHATSAPP_APP_SECRET`. Don't skip this: without it, anyone who finds your public address can send fake messages.
2. Restart `npm run dev`.
3. Log in as admin, open one company, go to **Settings**, and fill in the **Phone number ID** and **Access token**.

One number belongs to one company. To test another company with the same test number, clear it from the first one before adding it to the next.

### C. Let Meta reach your Mac
1. Install and start a tunnel, and leave it running:
   ```bash
   brew install cloudflared
   cloudflared tunnel --url http://localhost:3000
   ```
2. Copy the `https://....trycloudflare.com` address it prints. It changes every time you restart the tunnel.
3. In the Meta app, open **WhatsApp > Configuration** and find the webhook section. Enter:
   - **Callback URL:** `https://YOUR-ADDRESS.trycloudflare.com/api/whatsapp/webhook`
   - **Verify token:** the value of `WHATSAPP_VERIFY_TOKEN` in `.env`
4. Click **Verify and save**, then subscribe to the **messages** field. Nothing arrives without this step.

The tunnel makes the login page public too, so stop it when you finish testing.

### D. Try it
Send "What are your timings?" from your phone to the test number. The chat should appear in that company's inbox, and the reply should arrive on your phone.

## If something doesn't work

| Problem | Likely cause |
| --- | --- |
| "Cannot reach Ollama" | Run `brew services start ollama` |
| "Model ... is not downloaded" | Run the `ollama pull` command shown in the error |
| Meta says the webhook can't be verified | The app or tunnel isn't running, or the verify token doesn't match `.env` |
| Message sent, nothing in the inbox | The **messages** field isn't subscribed, the Phone number ID is wrong, or the App secret is wrong |
| Message is in the inbox but the reply failed | The access token has expired. Generate a new one in API Setup and save it in Settings |
| The opening message fails | WhatsApp only allows free text within 24 hours of the customer's last message. Message the number from your phone first |
| Everything stops | Your Mac went to sleep. Run `caffeinate -s` with the charger connected and the lid open |

## Before real clients use it

- Replace the temporary token, which expires quickly, with a **system user** token from Meta Business settings.
- Use a real phone number for each company, and add a payment method in Meta.
- Move the app to a server that stays on. If this Mac sleeps or loses internet, every client's agent stops.
- WhatsApp tokens are still stored unencrypted in the database. See `PLAN.md`, section 3, for this and the other open items.
