import express from "express"
import connection from "./connection.js"
import User from "./schema.js"
import bcrypt from "bcrypt"
import jwt from "jsonwebtoken"
import { auth, blocklist } from "./middleware.js"
import Product from "./product_schema.js"
import Cart from "./cart_schema.js"

const app = express()
app.use(express.json())

connection();

app.post("/signup", async (req, res) => {
    try {
        const { name, email, password, role } = req.body;

        if(!name || !email || !password){
            return res.status(400).json({message : "Fill all the fields..."});
        }

        const exist = await User.findOne({ email });
        if (exist) {
            return res.status(400).json({ message: "User already exists" });
        }

        const hashedPassword = await bcrypt.hash(password, 8);

        const user = await User.create({
            name,
            email,
            password: hashedPassword,
            role: role || "user"
        });

        res.status(201).json({
            message: "User registered successfully",
            user
        });

    } catch (err) {
        console.log(err);
        res.status(500).json({ message: err.message });
    }
});

app.post("/login", async (req, res) => {
    try {
        const { email, password } = req.body;
        const user = await User.findOne({ email });

        if(!email || !password){
            return res.status(400).json({message : "Fill all the feilds..."})
        }

        if (!user) {
            return res.status(400).json({ message: "User not found" });
        }

        const match = await bcrypt.compare(password, user.password);

        if (!match) {
            return res.status(400).json({ message: "Invalid password" });
        }

        const token = jwt.sign({ id: user._id, role: user.role }, "secretkey", { expiresIn: "1d" });
        return res.status(200).json({ message: "Login successfully...", token })
    }
    catch (error) {
        console.log(error);
        return res.status(500).json({ message: "Login failed..." });
    }
})

app.post("/product", auth, async (req, res) => {
    try {
        const { name, price, description, stock } = req.body;
        if (req.user.role !== "admin") {
            return res.status(401).json({ message: "Only admin can create product..." });
        }

        if(!name || !price || !description || !stock){
            return res.status(400).json({message : "Fill all the feilds..."});
        }

        const product = await Product.create({
            name,
            price,
            description,
            stock
        });
        return res.status(201).json({ message: "Product created successfully...", product });
    }
    catch (error) {
        console.log(error);
        return res.status(500).json({ message: "Product creation failed..." });
    }
})

app.put("/product/:id", auth, async (req, res) => {
    try {
        if (req.user.role !== "admin") {
            return res.status(401).json({ message: "Only admin can update product..." });
        }

        const product = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true });
        if (!product) {
            return res.status(404).json({ message: "Product not found..." });
        }
        return res.status(200).json({ message: "Product updated successfully...", product });
    }
    catch (error) {
        console.log(error);
        return res.status(500).json({ message: "error in product updating..." });
    }
})

app.get("/product", async (req, res) => {
    try {
        const product = await Product.find();
        return res.status(200).json({ product });
    }
    catch (error) {
        console.log(error);
        return res.status(500).json({ message: "error in getting product..." });
    }
})

app.delete("/product/delete/:id", auth, async (req, res) => {
    try{
        if(req.user.role !== "admin"){
            return res.status(401).json({message : "Only admin can delete product..."});
        }
        const product = await Product.findByIdAndDelete(req.params.id);
        if(!product){
            return res.status(401).json({message: "Product not found..."});
        }
        return res.status(200).json({message : "Product deleted successfully..."});
    }
    catch(error){
        console.log(error);
        return res.status(500).json({message : "Error in deleting product..."});
    }
})

app.post("/cart/add", auth, async (req, res) => {
  try {
    const { productId, quantity } = req.body;

    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    let cart = await Cart.findOne({ userId: req.user.id });

    if (!cart) {
      cart = await Cart.create({
        userId: req.user.id,
        items: [{ productId, quantity: quantity || 1 }]
      });

      return res.status(201).json({
        message: "Product added to new cart",
        cart
      });
    }

    const itemIndex = cart.items.findIndex(
      item => item.productId?.toString() === productId
    );

    if (itemIndex > -1) {
      cart.items[itemIndex].quantity += quantity || 1;
    } else {
      cart.items.push({
        productId,
        quantity: quantity || 1
      });
    }

    await cart.save();

    res.status(200).json({
      message: "Product added to cart",
      cart
    });

  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Server error" });
  }
});

app.delete("/cart/delete/:id", auth, async (req, res) => {
  try {
    const cart = await Cart.findOne({ userId: req.user.id });

    if (!cart) {
      return res.status(404).json({ message: "Cart not found" });
    }

    const initialLength = cart.items.length;
    cart.items = cart.items.filter(
      item => !item.productId.equals(req.params.id)
    );

    console.log("AFTER DELETE:", cart.items);

    if (cart.items.length === initialLength) {
      return res.status(404).json({
        message: "Product not found in cart"
      });
    }

    await cart.save();

    return res.status(200).json({
      message: "Product deleted successfully",
      cart
    });

  } catch (error) {
    console.log(error);
    return res.status(500).json({
      message: "Error in deleting product from cart"
    });
  }
});

app.get("/cart" , auth, async(req,res) => {
    try{
        const cart = await Cart.findOne({userId : req.user.id}).populate("items.productId");
        return res.status(200).json({cart});
    }
    catch(error){
        console.log(error);
        return res.status(500).json({message : "Error in getting cart..."});
    }
})

app.put("/cart/update/:id", auth, async(req,res) => {
    try{
        const {quantity} = req.body;
        const cart = await Cart.findOne({userId : req.user.id});
        const item = cart.items.find(item => item._id.equals(req.params.id));
        if(!item){
            return res.status(404).json({message : "Product not found in cart..."});
        }
        item.quantity = quantity;
        await cart.save();
        return res.status(200).json({message : "Cart updated successfully..."});
    }
    catch(error){
        console.log(error);
        return res.status(500).json({message : "Error in updating cart..."});
    }
})

app.listen(8000, () => {
    console.log("Server is running on port 8000");
})