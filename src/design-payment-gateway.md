title: Design a payment service
sum: Card, wallet or bank behind one method. The real question is what you do when the bank does not answer: did it take the money or not?
words: payment gateway provider card paypal upi stripe retry timeout idempotency key state machine strategy factory template method refund observer low level design
code: pay pay
---
A shop wants to say "take 25.00 from this customer" and does not want to know how a card, a wallet or a bank works. That is a class with one method. But networks fail, people press buttons twice, and money must be taken **exactly once**. This is what the interviewer wants to talk about.

> ex: The numbered slip at the chip stall|You hand in slip 57 and wait. It is loud, nobody answers. Did they hear you? You hand in slip 57 again. A bad cook makes two portions. A good cook looks at the number: "57, that one is already in the pan." The number makes it safe to ask twice.

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{good} Which ways to pay? | "Card and wallet, more later." | an interface `Provider`
{hot} The customer presses twice? | "Money may only be taken once." | a key for each payment
{hot} What if the bank says "busy"? | "Try again, up to three times." | a retry rule with pauses
{hot} What if the bank says nothing at all? | "What would you do?" | a third result: **we do not know**
{tcp} Who wants to know the result? | "The shop, the mail service." | listeners
{warm} Refunds, currencies? | "Later." | say where they fit
::

## Name: four answers, not two
Beginners think a payment works or fails. Look at what can really come back:

::stack What the bank says, and what you do
cols: answer | example | what you do
{good} yes | money was taken | PAID, tell everybody
{hot} no | card blocked, no money | DECLINED. Trying again brings the same no
{tcp} busy | "try later" | pause, then try again
{warm} silence | no answer within 10 seconds | **ask** first: "did you take number 57?" Only if not, charge again
::

Silence is the dangerous one. Perhaps your question got lost, perhaps only the answer. If you say "failed", the customer pays again and pays twice. If you say "paid", the shop may send goods for nothing.

::useq The money was taken, but the answer got lost
s: Shop | g: Gateway | b: Bank
0>1: pay("57", 25.00)
1>2: charge("57", 25.00)
2: takes the money
1: 10 seconds, nothing
1>2: ask("57")
2-->1: yes, it was taken
1-->0: PAID
::

::state The life of a payment
s:start@0,0.7 | NEW:hl@1,0.7 | PAID:ok@3,0 | DECLINED:bad@3,0.7 | UNKNOWN:new@3,1.5
s > NEW
NEW > PAID: yes
NEW > DECLINED: no
NEW > UNKNOWN: three tries, no word
UNKNOWN > PAID: asked later, yes
UNKNOWN > DECLINED: asked later, no
::

UNKNOWN is an honest state. A small job asks the bank again every few minutes until it is clear. The official word is **reconciliation**.

## Draw
::uml The classes
Gateway:hl@0,0 | - providers: Map of name to Provider | - payments: Map of key to Payment | - listeners: List | + pay(key, way, cents, account): Payment | + askAgain(key)
Payment:new@1.8,0 | + key: String | + way: String | + cents: int | - state: State
interface Provider:ok@0,1.7 | + charge(key, cents, account): Answer | + ask(key): Answer
CardProvider@0,2.9
WalletProvider@1.1,2.9
enum Answer@1.8,1.7 | YES, NO | BUSY, SILENCE
Gateway *--> 0..* Payment
Gateway --> 1..* Provider: one for each way
CardProvider ..|> Provider
WalletProvider ..|> Provider
Provider ..> Answer
::

The [Strategy](strategy.html) idea again: one interface, one class for each provider. In a real program such a class is also an [Adapter](adapter.html): it translates our `charge` into the language of the bank. The retry rule is the same for all, so it stands **once** in the gateway and not in every provider.

## Write
```java
import java.util.*;
import java.util.concurrent.*;
import java.util.function.*;

enum Answer { YES, NO, BUSY, SILENCE }

interface Provider {
    Answer charge(String key, int cents, String account);
    Answer ask(String key);         // was it charged? BUSY means: no, charge again
}

class Payment {
    enum State { NEW, PAID, DECLINED, UNKNOWN }
    final String key, way, account;
    final int cents;
    private State state = State.NEW;

    Payment(String key, String way, int cents, String account) {
        this.key = key;
        this.way = way;
        this.cents = cents;
        this.account = account;
    }
    synchronized State state() { return state; }
    synchronized void end(State s) { state = s; }
}

class Gateway {
    private static final int TRIES = 3;
    private final Map<String, Provider> providers;
    private final Map<String, Payment> payments = new ConcurrentHashMap<>();
    private final List<Consumer<Payment>> listeners = new CopyOnWriteArrayList<>();
    private final LongConsumer pause;               // milliseconds

    Gateway(Map<String, Provider> providers, LongConsumer pause) {
        this.providers = Map.copyOf(providers);
        this.pause = pause;
    }
    void listen(Consumer<Payment> l) { listeners.add(l); }

    Payment pay(String key, String way, int cents, String account) {
        if (!providers.containsKey(way))
            throw new IllegalArgumentException("no way " + way);
        Payment p = payments.computeIfAbsent(key, k -> new Payment(k, way, cents, account));
        if (p.cents != cents)
            throw new IllegalArgumentException("key used for another sum");
        synchronized (p) {                          // a second click waits here
            if (p.state() == Payment.State.NEW) run(p);
        }
        return p;
    }
    void askAgain(String key) {                     // a timer calls this later
        Payment p = payments.get(key);
        synchronized (p) {
            if (p.state() == Payment.State.UNKNOWN)
                finish(p, providers.get(p.way).ask(key));
        }
    }
    private void run(Payment p) {
        Provider provider = providers.get(p.way);
        Answer answer = provider.charge(p.key, p.cents, p.account);
        for (int i = 1; i < TRIES; i++) {
            if (answer == Answer.YES || answer == Answer.NO) break;
            pause.accept(1000L << (i - 1));     // 1 s, 2 s
            if (answer == Answer.SILENCE) answer = provider.ask(p.key);
            else answer = provider.charge(p.key, p.cents, p.account);
        }
        finish(p, answer);
    }
    private void finish(Payment p, Answer answer) {
        p.end(switch (answer) {
            case YES -> Payment.State.PAID;
            case NO, BUSY -> Payment.State.DECLINED;    // busy: surely no money was taken
            case SILENCE -> Payment.State.UNKNOWN;
        });
        for (var l : listeners) l.accept(p);
    }
}
```
```python
from collections.abc import Callable
from enum import Enum, auto
from threading import RLock, Thread
from typing import Protocol

class Answer(Enum):
    YES = auto()
    NO = auto()
    BUSY = auto()
    SILENCE = auto()

class Provider(Protocol):
    def charge(self, key: str, cents: int, account: str) -> Answer: ...
    def ask(self, key: str) -> Answer: ...  # was it charged? BUSY means: no, charge again

class State(Enum):
    NEW = auto()
    PAID = auto()
    DECLINED = auto()
    UNKNOWN = auto()

class Payment:
    def __init__(self, key: str, way: str, cents: int, account: str) -> None:
        self.key = key
        self.way = way
        self.cents = cents
        self.account = account
        self.state = State.NEW
        self.lock = RLock()

class Gateway:
    TRIES = 3

    def __init__(self, providers: dict[str, Provider],
                 pause: Callable[[int], None]) -> None:
        self._providers = providers
        self._pause = pause                         # milliseconds
        self._payments: dict[str, Payment] = {}
        self._listeners: list[Callable[[Payment], None]] = []
        self._lock = RLock()

    def listen(self, listener: Callable[[Payment], None]) -> None:
        self._listeners.append(listener)

    def pay(self, key: str, way: str, cents: int, account: str) -> Payment:
        if way not in self._providers:
            raise ValueError(f"no way {way}")
        with self._lock:
            p = self._payments.setdefault(key, Payment(key, way, cents, account))
        if p.cents != cents:
            raise ValueError("key used for another sum")
        with p.lock:                                # a second click waits here
            if p.state is State.NEW:
                self._run(p)
        return p

    def ask_again(self, key: str) -> None:          # a timer calls this later
        p = self._payments[key]
        with p.lock:
            if p.state is State.UNKNOWN:
                self._finish(p, self._providers[p.way].ask(key))

    def _run(self, p: Payment) -> None:
        provider = self._providers[p.way]
        answer = provider.charge(p.key, p.cents, p.account)
        for i in range(1, self.TRIES):
            if answer in (Answer.YES, Answer.NO):
                break
            self._pause(1000 << (i - 1))            # 1 s, 2 s
            if answer is Answer.SILENCE:
                answer = provider.ask(p.key)
            else:
                answer = provider.charge(p.key, p.cents, p.account)
        self._finish(p, answer)

    def _finish(self, p: Payment, answer: Answer) -> None:
        p.state = {Answer.YES: State.PAID,
                   Answer.NO: State.DECLINED,
                   Answer.BUSY: State.DECLINED,     # busy: surely no money was taken
                   Answer.SILENCE: State.UNKNOWN}[answer]
        for listener in self._listeners:
            listener(p)
```

The most important line is `computeIfAbsent`: for one key there is **one** payment object, no matter how many clicks arrive. The second click waits for the lock, finds PAID and gets the same payment back. The key comes from the shop, for example the number of the order. The official name is **idempotency key**.

A play bank answers from a list, so we can test every case:

```java
class PlayBank implements Provider {
    private final Deque<Answer> script = new ArrayDeque<>();
    int charges = 0;
    PlayBank(Answer... answers) { script.addAll(List.of(answers)); }

    public synchronized Answer charge(String key, int cents, String account) {
        charges++;
        return script.isEmpty() ? Answer.YES : script.poll();
    }
    public synchronized Answer ask(String key) {
        return script.isEmpty() ? Answer.YES : script.poll();
    }
}
PlayBank card = new PlayBank(Answer.YES, Answer.NO, Answer.BUSY, Answer.BUSY, Answer.YES,
    Answer.SILENCE, Answer.YES, Answer.SILENCE, Answer.SILENCE, Answer.SILENCE);
Gateway g = new Gateway(Map.of("card", card), ms -> System.out.println("  wait " + ms));
g.listen(p -> System.out.println(p.key + ": " + p.state()));
for (String key : List.of("o1", "o2", "o3", "o4", "o5")) g.pay(key, "card", 2500, "4711");
g.askAgain("o5");
System.out.println("o1 again: " + g.pay("o1", "card", 2500, "4711").state());
try { g.pay("o1", "card", 9900, "4711"); }
catch (IllegalArgumentException e) { System.out.println(e.getMessage()); }

PlayBank busy = new PlayBank();
Gateway shop = new Gateway(Map.of("card", busy), ms -> { });
Thread[] clicks = new Thread[8];
for (int i = 0; i < 8; i++) {
    clicks[i] = new Thread(() -> shop.pay("o9", "card", 2500, "4711"));
    clicks[i].start();
}
for (Thread c : clicks) c.join();
System.out.println("8 clicks, " + busy.charges + " charge");
```
```python
class PlayBank:
    def __init__(self, *answers: Answer) -> None:
        self._script = list(answers)
        self.charges = 0

    def charge(self, key: str, cents: int, account: str) -> Answer:
        self.charges += 1
        return self.ask(key)

    def ask(self, key: str) -> Answer:
        return self._script.pop(0) if self._script else Answer.YES

card = PlayBank(Answer.YES, Answer.NO, Answer.BUSY, Answer.BUSY, Answer.YES,
                Answer.SILENCE, Answer.YES, Answer.SILENCE, Answer.SILENCE, Answer.SILENCE)
g = Gateway({"card": card}, lambda ms: print("  wait", ms))
g.listen(lambda p: print(f"{p.key}: {p.state.name}"))
for key in ("o1", "o2", "o3", "o4", "o5"):
    g.pay(key, "card", 2500, "4711")
g.ask_again("o5")
print("o1 again:", g.pay("o1", "card", 2500, "4711").state.name)
try:
    g.pay("o1", "card", 9900, "4711")
except ValueError as error:
    print(error)

busy = PlayBank()
shop = Gateway({"card": busy}, lambda ms: None)
clicks = [Thread(target=shop.pay, args=("o9", "card", 2500, "4711")) for _ in range(8)]
for c in clicks:
    c.start()
for c in clicks:
    c.join()
print(f"8 clicks, {busy.charges} charge")
```
```text
o1: PAID
o2: DECLINED
  wait 1000
  wait 2000
o3: PAID
  wait 1000
o4: PAID
  wait 1000
  wait 2000
o5: UNKNOWN
o5: PAID
o1 again: PAID
key used for another sum
8 clicks, 1 charge
```

## Change
::lanes Two clicks, one key
x: 0, 1, 2, 3, 4
lane Click 1 :: 0-1 key is new:ok; 1-3 bank works; 3-4 PAID:ok
lane Click 2 :: 0.5-3 same key, waits; 3-4 PAID:ok
::

::stack What else the interviewer may ask
cols: new wish | what changes
{good} A new provider | one class, one entry in the map
{good} Refund | a new object `Refund` with its own key that points to the payment. Never change the old one
{tcp} The program stops in the middle | save the payment as NEW **before** you call the bank. After the start, ask for all NEW ones
{tcp} Card provider is down | a second provider for the same way, after some failures take the other one
{warm} Never write card numbers in a log | store only a token that the provider gives you
::

## How to say it
> "All providers implement one interface, and a map finds the right one. Every payment has an idempotency key from the shop, so the same order is charged only once, even with two clicks. The bank can answer yes, no, busy, or nothing. No is final, busy is tried again with pauses. After silence I do not charge again, I ask with the key. If it is still open, the state is UNKNOWN, and a job clears it later."

## The official words
| They say | It means |
| **Timeout** | No answer within the time that you wait, here 10 seconds |
| **Idempotent** | Doing it twice has the same effect as doing it once |
| **Transient error, permanent error** | "Busy" goes away by itself, "card blocked" does not |
| **Exponential backoff** | Each pause is twice as long as the one before |
| **PSP (payment service provider)** | The company that really takes the money, behind a provider class |
| **Authorize, capture** | First the bank puts the money aside, later it is really taken |
| **Observer pattern** | The shop and the mail service hear the result |

!! One key, one payment. The same key returns the same result.
!! Yes, no, busy, silence: four answers, four ways to go on.
!! After silence ask, do not pay again. Unknown is an honest state.

?? What is an idempotency key?
A name for one payment that the caller chooses, for example the order number. If the same key comes again, no second charge is made, the first result is returned.
?? Why do you not try again after "card blocked"?
The answer will be the same. Only problems that go away by themselves, like "busy", are worth another try.
?? The bank does not answer. Why is "failed" the wrong word?
Perhaps the money was taken and only the answer was lost. The customer would pay again. So ask the bank with the key, and say UNKNOWN until it is clear.
?? Why does the retry rule stand in the gateway and not in the providers?
It is the same for all of them. In one place it can be changed and tested once, and a new provider stays small.
?? Why is a payment saved before the bank is called?
If the program stops after the call, the saved entry tells you that something was begun. Then you can ask the bank with its key.
