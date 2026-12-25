title: The Law of Demeter: talk only to your friends
sum: Why a long chain of calls is a trap, who an object may talk to, and how to ask for the result and not for the way.
words: law of demeter lod principle of least knowledge train wreck method chaining getters tell don't ask coupling middle man friends only talk to your immediate friends
code: chain good stream
---
The **Law of Demeter** says: an object should talk only to its **direct friends**, not to the friends of its friends. It is also called the *principle of least knowledge*. It got its name from a research project called Demeter at Northeastern University in Boston, in 1987.

> ex: Towels in a hotel|You need a fresh towel. You call the front desk. You do not walk into the cellar, look for the laundry, open the third cupboard and take one. If the hotel moves the laundry to another house tomorrow, your call to the front desk still works.

## The problem: a train of calls
A parcel service wants to tell the driver to ring at the neighbour's door. The customer app does it like this:

```java
class Phone {
    void call(String text) { System.out.println("ring ring: " + text); }
}
class Driver {
    private final Phone phone = new Phone();
    Phone getPhone() { return phone; }
}
class Van {
    private final Driver driver = new Driver();
    Driver getDriver() { return driver; }
}
class OpenParcel {
    private final Van van = new Van();
    Van getVan() { return van; }
}

OpenParcel parcel = new OpenParcel();
parcel.getVan().getDriver().getPhone().call("please ring next door");
```
```python
class Phone:
    def call(self, text: str) -> None:
        print("ring ring: " + text)

class Driver:
    def __init__(self) -> None:
        self.phone = Phone()

class Van:
    def __init__(self) -> None:
        self.driver = Driver()

class OpenParcel:
    def __init__(self) -> None:
        self.van = Van()

parcel = OpenParcel()
parcel.van.driver.phone.call("please ring next door")
```
```text
ring ring: please ring next door
```

::flow Four wagons for one wish
App:c@0,0 | Parcel:s@1,0 | Van:s@2,0
Phone:hl@1,1 | Driver:s@2,1
App > Parcel: 1
Parcel > Van: 2. getVan()
Van > Driver: 3. getDriver()
Driver > Phone: 4. getPhone()
App => Phone: 5. call("ring next door")
::

People call such a line a **train wreck**: one wagon after the other. The app only wanted one thing, but to get there it had to know the whole inside of the company: that a parcel lies in a van, that a van has one driver, that a driver has a phone.

::uml The app knows four classes, and needs only one of them
CustomerApp:bad@0,0
OpenParcel@1,0 | Van@2,0 | Driver@2,1 | Phone@1,1
CustomerApp --> OpenParcel
OpenParcel --> Van
Van --> Driver
Driver --> Phone
! CustomerApp ..> Van: knows too
! CustomerApp ..> Phone: knows too
! CustomerApp ..> Driver: knows too
::

Then the company changes. Some parcels travel by cargo bike. Some vans have two drivers. Some parcels are not in a van yet, they are still in the depot. **Every** line of this kind in the whole program breaks, or worse, it stops with a null error at night.

::stack One change inside, and who has to notice it
cols: Change in the company | With the long chain | With one direct question
{plain} Cargo bikes instead of vans | every caller | only the parcel
{plain} Two drivers in one van | every caller | only the van
{plain} Parcel still in the depot | every caller checks for null | only the parcel
::

## The better way: ask your friend, and let the friend ask
Say what you want. Do not walk there yourself.

```java
import java.util.Optional;

class Bike {
    private final String rider;
    Bike(String rider) { this.rider = rider; }
    void tell(String text) { System.out.println(rider + " reads: " + text); }
}

class Parcel {
    private Bike bike;                    // empty as long as it is in the depot

    void loadOn(Bike b) { bike = b; }

    void tellDriver(String text) {
        if (bike == null) System.out.println("note for the depot: " + text);
        else bike.tell(text);
    }
}

Parcel gift = new Parcel();
gift.tellDriver("please ring next door");
gift.loadOn(new Bike("Dev"));
gift.tellDriver("please ring next door");
```
```python
class Bike:
    def __init__(self, rider: str) -> None:
        self._rider = rider

    def tell(self, text: str) -> None:
        print(f"{self._rider} reads: {text}")

class Parcel:
    def __init__(self) -> None:
        self._bike: Bike | None = None    # empty as long as it is in the depot

    def load_on(self, b: Bike) -> None:
        self._bike = b

    def tell_driver(self, text: str) -> None:
        if self._bike is None:
            print("note for the depot: " + text)
        else:
            self._bike.tell(text)

gift = Parcel()
gift.tell_driver("please ring next door")
gift.load_on(Bike("Dev"))
gift.tell_driver("please ring next door")
```
```text
note for the depot: please ring next door
Dev reads: please ring next door
```

::useq Each one talks only to the next
app: CustomerApp | gift: Parcel | bike: Bike
0>1: tellDriver("ring next door")
1: am I on a bike? yes
1>2: tell("ring next door")
2-->1: done
1-->0: done
::

The app now knows one class and one method. The case "still in the depot" is handled once, in the only place that knows about it.

## Who is a friend?
Inside a method you may call methods of:

::stack The list of friends
cols: Friend | Example inside `Parcel`
{good} Yourself | `this.weight()`
{good} Your own fields | `bike.tell(...)`
{good} The inputs of this method | `loadOn(Bike b)`: you may call `b`
{good} What you made yourself in this method | `new Label().print()`
{hot} What somebody else gave you as an answer | `bike.getRider().getPhone()`: a stranger
::

::flow Friends are one step away
You:c@0,1 | Your fields:ok@1,0 | Your inputs:ok@1,1 | Things you made:ok@1,2
Their friends:bad@2,1
You +> Your fields
You +> Your inputs
You +> Things you made
You => Their friends: do not go there yourself
::

## Count the meaning, not the dots
Not every line with many dots is wrong. The law is about **walking through other objects**, not about dots.

```java
import java.util.*;

record Address(String street, String town) {}
record Letter(String to, Address address) {}

List<Letter> letters = List.of(
    new Letter("Anna", new Address("Lake Road 3", "Bonn")),
    new Letter("Ben", new Address("High Street 9", "Rome")));

String towns = String.join(", ", letters.stream()
    .map(l -> l.address().town()).sorted().toList());
System.out.println(towns);
```
```python
from dataclasses import dataclass

@dataclass(frozen=True)
class Address:
    street: str
    town: str

@dataclass(frozen=True)
class Letter:
    to: str
    address: Address

letters = [Letter("Anna", Address("Lake Road 3", "Bonn")),
           Letter("Ben", Address("High Street 9", "Rome"))]

towns = ", ".join(sorted(l.address.town for l in letters))
print(towns)
```
```text
Bonn, Rome
```

::note Many dots, but different things
list.stream().map(...).sorted() || **Fine.** The same kind of thing comes back each time
builder.name("x").size(3).build() || **Fine.** You talk to one builder all the time
letter.address().town() || **Fine.** Plain data without behaviour, there is nothing to hide
parcel.getVan().getDriver().getPhone() || **Not fine.** You walk through three objects with their own life
::

## Do not overdo it
If you follow the law blindly, a class gets thirty small methods that only pass a call on: `parcel.driverName()`, `parcel.driverPhone()`, `parcel.driverAge()` ... Such a class is called a **middle man**. The cure is to ask again: *what does the caller really want?* Seldom does it want the phone number. It wants to **tell the driver something**. One method with a purpose replaces five that hand out data.

> tip: From question to wish|Bad: "Give me your van, so that I can get the driver, so that I can get the phone." Better: "Tell the driver this." This is the same idea as *tell, don't ask* in [Encapsulation](encapsulation.html).

## The official words
| They say | It means |
| **LoD** | Short for the Law of Demeter |
| **Method chaining** | Many calls in one line. Harmless if one object answers them all |
| **Tight coupling** | The caller knows how everybody is built inside |
| **Delegation** | The parcel gets the call and passes it on to the bike |
| **Message chain** | Another name for the train wreck |

!! I talk only to my direct friends: my fields, my inputs and what I made myself.
!! A chain like getVan().getDriver().getPhone() tells the caller how everybody is built inside. I replace it by one method that says what I want.
!! Dots alone are not the problem. Streams, builders and plain data are fine.

?? What does the Law of Demeter say in one sentence?
Talk only to your direct friends, not to the friends of your friends.
?? Why is a chain of getters dangerous?
The caller depends on the inside of every object on the way. If one of them changes, all callers must change.
?? Who are the friends of a method?
The object itself, its fields, the inputs of the method, and objects that the method made.
?? Is `list.stream().filter(...).map(...)` against the law?
No. You stay with the same kind of object and do not walk through the inside of others.
?? What is a middle man?
A class full of methods that only pass a call on. Better offer one method that does what the caller really wants.
