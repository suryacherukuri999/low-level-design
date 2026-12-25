title: Design a vending machine
sum: Coins in, product out. Draw the states first, and the whole program almost writes itself.
words: vending machine state pattern coins change refund slot product motor atomic delivery cancel low level design
code: vend vend
---
A machine at the lake sells water, sun cream and towels. You put coins in, press a code, and the product falls down. The interviewer asks this question to see one thing: do you notice that **the same button means something else at another moment**?

> ex: A shy shop assistant|The assistant does one thing after the other. With no money on the table they only say prices. With money on the table they count. While they fetch the product from the shelf, they do not take more coins: "One moment, please." Same questions, but another answer in each situation. These situations are called **states**.

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{good} First money, then the code? | "Yes. Without money the code shows the price." | the code button has two meanings
{good} Which coins? | "50, 100 and 200 cents. There is always enough change." | count in cents, no floating numbers
{hot} Can I cancel? | "Yes, until the motor runs. All money comes back." | money is only borrowed until the end
{hot} What if the product gets stuck? | "All money back." | a sensor says "fallen" or "stuck"
{hot} Coins while the motor runs? | "Give them back at once." | one customer at a time
{warm} Card payment? | "Later." | leave a place
::

## Draw the states first
Do this **before** any class. It takes one minute, and it finds the special cases for you.

::state Three states, four events
s:start@0,0 | Waiting@1,0 | HasMoney:hl@2.6,0 | Delivering:new@2.6,1.5
s > Waiting
Waiting > HasMoney: coin
HasMoney > HasMoney: another coin
HasMoney > Waiting: cancel, money back
HasMoney > Delivering: code, enough money
Delivering > Waiting: fallen or stuck
::

Now ask for each state: what does each event do here? Three states and four events make twelve answers.

::stack Twelve answers, half of them are "no"
cols: state | coin | code | cancel | sensor
{tcp} Waiting | keep it, go to HasMoney | show the price | nothing | nothing
{hot} HasMoney | add it | enough? start the motor | all money back | nothing
{good} Delivering | give it back | "please wait" | nothing | fallen: give change. Stuck: all money back
::

With `if` in each button method you would write these answers mixed together. With the [State](state.html) pattern each **row** becomes one small class. And because many answers are "nothing", the interface gives them as a default.

## Draw the classes
::uml The machine and its states
Machine:hl@0,0.3 | - slots: Map | - state: State | + insert(cents) | + choose(code) | + cancel() | + sensor(fallen)
Slot@0,2 | + product: Product | - left: int | + takeOne() | + refill(n)
record Product@1.7,2 | + name: String | + price: int
interface State:new@1.7,0.3 | + insert(m, cents): State | + choose(m, code): State | + cancel(m): State | + sensor(m, fallen): State
Waiting:new@3.4,0
HasMoney:new@3.4,0.7 | + cents: int
Delivering:new@3.4,1.6 | + code, cents
Machine *--> 1..* Slot
Slot --> 1 Product
Machine --> 1 State
Waiting ..|> State
HasMoney ..|> State
Delivering ..|> State
::

Notice where the money lives: **inside the state**. `Waiting` has no field for cents, so "waiting with 200 cents inside" cannot even be written down.

::useq Water for 150, paid with 200
Ben:actor | m: Machine | h: HasMoney | d: Delivering
0>1: insert(200)
1>1: state = HasMoney(200)
1-->0: "200"
0>1: choose("B2")
1>2: choose(m, "B2")
2>2: enough? motor on
2-->1: Delivering("B2", 200)
1-->0: motor runs
0: the sensor sees the water fall
1>3: sensor(m, true)
3>3: one piece less
3-->1: Waiting, 50 back
1>>0: 50 cents
::

## Write
First the machine. Each public method does the same: ask the state, take over the next state. `show`, `giveBack` and `motor` stand for the hardware.

```java
import java.util.*;

record Product(String name, int price) { }

class Slot {
    final Product product;
    private int left;
    Slot(Product product, int left) { this.product = product; this.left = left; }
    boolean isEmpty() { return left == 0; }
    void takeOne() { left--; }
    void refill(int n) { left += n; }
}

class Machine {
    private final Map<String, Slot> slots;
    private State state = new Waiting();

    Machine(Map<String, Slot> slots) { this.slots = slots; }

    synchronized void insert(int cents) { state = state.insert(this, cents); }
    synchronized void choose(String code) {
        if (slots.containsKey(code)) state = state.choose(this, code);
        else show("no slot " + code);
    }
    synchronized void cancel() { state = state.cancel(this); }
    synchronized void sensor(boolean fallen) { state = state.sensor(this, fallen); }

    Slot slot(String code) { return slots.get(code); }
    void show(String text) { System.out.println("[display] " + text); }
    void giveBack(int cents) { if (cents > 0) System.out.println("[coins] back " + cents); }
    void motor(String code) { System.out.println("[motor] " + code); }
}
```
```python
from dataclasses import dataclass
from threading import RLock

@dataclass(frozen=True)
class Product:
    name: str
    price: int  # cents

class Slot:
    def __init__(self, product: Product, left: int) -> None:
        self.product = product
        self._left = left

    def is_empty(self) -> bool:
        return self._left == 0

    def take_one(self) -> None:
        self._left -= 1

    def refill(self, n: int) -> None:
        self._left += n

class Machine:
    def __init__(self, slots: dict[str, Slot]) -> None:
        self._slots = slots
        self._state: State = Waiting()
        self._lock = RLock()

    def insert(self, cents: int) -> None:
        with self._lock:
            self._state = self._state.insert(self, cents)

    def choose(self, code: str) -> None:
        with self._lock:
            if code in self._slots:
                self._state = self._state.choose(self, code)
            else:
                self.show(f"no slot {code}")

    def cancel(self) -> None:
        with self._lock:
            self._state = self._state.cancel(self)

    def sensor(self, fallen: bool) -> None:
        with self._lock:
            self._state = self._state.sensor(self, fallen)

    def slot(self, code: str) -> Slot:
        return self._slots[code]

    def show(self, text: str) -> None:
        print(f"[display] {text}")

    def give_back(self, cents: int) -> None:
        if cents > 0:
            print(f"[coins] back {cents}")

    def motor(self, code: str) -> None:
        print(f"[motor] {code}")
```

Now the states. Read them next to the table above: each class is one row.

```java
interface State {                                         // the defaults say "not now"
    default State insert(Machine m, int cents) { m.giveBack(cents); return this; }
    default State choose(Machine m, String code) { m.show("please wait"); return this; }
    default State cancel(Machine m) { return this; }
    default State sensor(Machine m, boolean fallen) { return this; }
}
record Waiting() implements State {
    @Override public State insert(Machine m, int cents) { return new HasMoney(cents); }
    @Override public State choose(Machine m, String code) {
        Product p = m.slot(code).product;
        m.show(p.name() + " costs " + p.price());
        return this;
    }
}
record HasMoney(int cents) implements State {
    @Override public State insert(Machine m, int more) {
        return new HasMoney(cents + more);
    }
    @Override public State choose(Machine m, String code) {
        Slot s = m.slot(code);
        if (s.isEmpty()) { m.show("sold out"); return this; }
        int missing = s.product.price() - cents;
        if (missing > 0) { m.show("still " + missing); return this; }
        m.motor(code);
        return new Delivering(code, cents);
    }
    @Override public State cancel(Machine m) { m.giveBack(cents); return new Waiting(); }
}
record Delivering(String code, int cents) implements State {
    @Override public State sensor(Machine m, boolean fallen) {
        Slot s = m.slot(code);
        if (fallen) s.takeOne(); else m.show("sorry, it is stuck");
        m.giveBack(fallen ? cents - s.product.price() : cents);
        return new Waiting();
    }
}

Machine m = new Machine(Map.of(
    "A1", new Slot(new Product("towel", 200), 1),
    "B2", new Slot(new Product("water", 150), 5)));
m.choose("B2");
m.insert(100);
m.choose("B2");
m.insert(100);
m.choose("B2");
m.insert(50);
m.sensor(true);
m.insert(200);
m.choose("A1");
m.sensor(false);
m.insert(100);
m.cancel();
```
```python
class State:  # the defaults say "not now"
    def insert(self, m: Machine, cents: int) -> "State":
        m.give_back(cents)
        return self

    def choose(self, m: Machine, code: str) -> "State":
        m.show("please wait")
        return self

    def cancel(self, m: Machine) -> "State":
        return self

    def sensor(self, m: Machine, fallen: bool) -> "State":
        return self

class Waiting(State):
    def insert(self, m: Machine, cents: int) -> State:
        return HasMoney(cents)

    def choose(self, m: Machine, code: str) -> State:
        p = m.slot(code).product
        m.show(f"{p.name} costs {p.price}")
        return self

@dataclass(frozen=True)
class HasMoney(State):
    cents: int

    def insert(self, m: Machine, cents: int) -> State:
        return HasMoney(self.cents + cents)

    def choose(self, m: Machine, code: str) -> State:
        s = m.slot(code)
        if s.is_empty():
            m.show("sold out")
            return self
        missing = s.product.price - self.cents
        if missing > 0:
            m.show(f"still {missing}")
            return self
        m.motor(code)
        return Delivering(code, self.cents)

    def cancel(self, m: Machine) -> State:
        m.give_back(self.cents)
        return Waiting()

@dataclass(frozen=True)
class Delivering(State):
    code: str
    cents: int

    def sensor(self, m: Machine, fallen: bool) -> State:
        s = m.slot(self.code)
        if fallen:
            s.take_one()
        else:
            m.show("sorry, it is stuck")
        m.give_back(self.cents - s.product.price if fallen else self.cents)
        return Waiting()

m = Machine({"A1": Slot(Product("towel", 200), 1), "B2": Slot(Product("water", 150), 5)})
m.choose("B2")
m.insert(100)
m.choose("B2")
m.insert(100)
m.choose("B2")
m.insert(50)
m.sensor(True)
m.insert(200)
m.choose("A1")
m.sensor(False)
m.insert(100)
m.cancel()
```
```text
[display] water costs 150
[display] still 50
[motor] B2
[coins] back 50
[coins] back 50
[motor] A1
[display] sorry, it is stuck
[coins] back 200
[coins] back 100
```

The first "back 50" is the coin that came while the motor was running. The second is the change: 200 paid, 150 for the water.

## Product or money, never neither
The stock goes down only **after** the sensor has seen the product fall. Until then the money still belongs to the customer. So there are only two ends: product and change, or all money back. This is called **all or nothing**.

::lanes When does the money change its owner?
x: coin, code, motor, fallen
lane Money :: 0-3 belongs to the customer:ok; 3-3.6 machine:warm
lane Product :: 0-3 belongs to the machine:warm; 3-3.6 customer:ok
mark 3: sensor
::

## Change
**Two at once?** There is one customer in front of the machine. But the sensor, the buttons and the service person with the refill are separate threads. All public methods take the same lock, so events come one after the other.

::stack What else the interviewer may ask
cols: new wish | what changes
{good} Card payment | a new event `paid(cents)`, it leads to `HasMoney` like a coin
{tcp} Service opens the door | a new state `Service`: everything is refused, only refill works
{tcp} Not always enough change | before the motor starts, ask the coin box if it can pay the change. The search is shown in [the cash machine](design-atm.html)
{tcp} Tell the office when a slot is empty | a listener in `takeOne`, see [Observer](observer.html)
{warm} Two products in one purchase | the state keeps a list of codes, and pays at the end
::

## How to say it
> "The same button means different things at different moments, so I draw the states first: waiting, has money, delivering. Each state is a small class with four methods, and it returns the next state. The money lives inside the state. The stock goes down only when the sensor sees the product fall, so the customer gets the product or all the money."

## The official words
| They say | It means |
| **Finite state machine** | A few states, and fixed steps between them |
| **Transition** | The arrow from one state to the next |
| **Refund** | Giving the money back |
| **Atomic** | All or nothing: product and change, or all the money |
| **Inventory** | The stock in all the slots |

!! Draw the states before the classes. Then each row of the table becomes one class.
!! Money and product change owner in one moment: when the sensor says "fallen".
!! Defaults in the state interface say "not now", so each state shows only what is special.

?? Why does the code button need the State pattern?
It shows the price, starts the motor or says "please wait", depending on the moment. Each state gives its own answer.
?? Why is the inserted money a field of the state?
Only in some states is there money at all. A machine that waits cannot hold money by mistake.
?? What happens with a coin while the motor runs?
Delivering does not override insert, so the default gives the coin back at once.
?? When is one piece taken from the stock, and why then?
When the sensor says the product has fallen. If it is stuck, nothing was sold and all money goes back.
?? How do you add card payment?
As a new event that leads to HasMoney, like a coin. The other states stay as they are.
